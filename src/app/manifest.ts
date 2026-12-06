import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ManosPro",
    short_name: "ManosPro",
    description:
      "Encontre profissionais autônomos verificados e solicite orçamentos no Brasil e na Argentina.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#1B1E22",
    theme_color: "#24272B",
    lang: "pt-BR",
    categories: ["business", "lifestyle", "utilities"],
    // Ícone temporário: usa o logo (1024x1024, já publicado no repo) até os
    // ícones dedicados em /icons/* (192/512/maskable) serem enviados ao GitHub.
    icons: [
      {
        src: "/manospro-logo.png",
        sizes: "1024x1024",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Encontrar profissionais",
        short_name: "Profissionais",
        description: "Buscar especialistas verificados por serviço e região",
        url: "/profissionais",
        icons: [
          {
            src: "/manospro-logo.png",
            sizes: "1024x1024",
            type: "image/png",
          },
        ],
      },
      {
        name: "Categorias de serviço",
        short_name: "Categorias",
        description: "Explorar especialidades por categoria",
        url: "/categorias",
        icons: [
          {
            src: "/manospro-logo.png",
            sizes: "1024x1024",
            type: "image/png",
          },
        ],
      },
    ],
  };
}
