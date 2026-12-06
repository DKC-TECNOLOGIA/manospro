import type { ServiceCategory } from "@/types/domain";

/**
 * Normaliza texto para comparação de busca: minúsculas, sem acentos e com
 * espaços colapsados. Assim "Elétrico", "electrico" e "ELÉTRICO" equivalem.
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function searchableCategoryTexts(category: ServiceCategory): string[] {
  return [
    category.slug,
    category.name["es-AR"],
    category.name["pt-BR"],
    ...category.examples["es-AR"],
    ...category.examples["pt-BR"],
  ]
    .map((text) => normalizeSearchText(text))
    .filter((text) => text.length > 0);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prevRow: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const currRow: number[] = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      const deletion = (prevRow[j] ?? 0) + 1;
      const insertion = (currRow[j - 1] ?? 0) + 1;
      const substitution = (prevRow[j - 1] ?? 0) + cost;
      currRow.push(Math.min(deletion, insertion, substitution));
    }
    prevRow = currRow;
  }
  return prevRow[b.length] ?? 0;
}

function termMatchesTexts(term: string, texts: string[]): boolean {
  const words = term.split(" ").filter((word) => word.length >= 3);
  return texts.some((text) => {
    // Correspondência por substring nos dois sentidos ("gas" casa com
    // "Electricidad y Gas"; "electricista" casa com o exemplo "Electricista").
    if (text.includes(term) || term.includes(text)) return true;
    // Termo com várias palavras: todas precisam aparecer no texto.
    if (words.length > 1 && words.every((word) => text.includes(word))) {
      return true;
    }
    // Tolerância a 1 erro de digitação/variação entre pt-BR e es-AR
    // ("eletricista" casa com "electricista", distância 1). Só para termos
    // com 4+ letras, para não gerar falsos positivos em palavras curtas.
    if (term.length >= 4) {
      const textWords = text.split(" ");
      if (
        textWords.some(
          (word) => word.length >= 4 && levenshtein(term, word) <= 1
        )
      ) {
        return true;
      }
    }
    return false;
  });
}

/**
 * Resolve o termo livre para slugs de categoria: a busca passa a encontrar
 * por ofício/categoria/especialidade (nome da categoria, slug e exemplos em
 * es-AR e pt-BR), e não só por nome do profissional ou título do serviço.
 * Ex.: "Electricista" resolve para a categoria "electricidad-y-gas", cujo
 * exemplo em es-AR é "Electricista".
 */
export function findCategorySlugsForSearchTerm(
  searchTerm: string,
  categories: ServiceCategory[]
): string[] {
  const term = normalizeSearchText(searchTerm);
  if (term.length < 2) return [];

  const slugs: string[] = [];
  for (const category of categories) {
    if (termMatchesTexts(term, searchableCategoryTexts(category))) {
      slugs.push(category.slug);
    }
  }
  return slugs;
}

export interface SecondarySpecialtyRow {
  user_id: string;
  secondary_specialties: string[] | null;
}

/**
 * Encontra profissionais cujas especialidades secundárias casam com o termo
 * livre. A coluna é um array (`text[]`) e o PostgREST não oferece `ilike`
 * sobre arrays, por isso a comparação é feita aqui, com normalização
 * (acentos e caixa), sobre as linhas já trazidas da consulta.
 */
export function findUserIdsBySecondarySpecialty(
  searchTerm: string,
  rows: SecondarySpecialtyRow[]
): string[] {
  const term = normalizeSearchText(searchTerm);
  if (term.length < 2) return [];

  const ids: string[] = [];
  for (const row of rows) {
    const specialties = (row.secondary_specialties ?? [])
      .map((specialty) => normalizeSearchText(specialty))
      .filter((specialty) => specialty.length > 0);
    if (termMatchesTexts(term, specialties)) {
      ids.push(row.user_id);
    }
  }
  return ids;
}
