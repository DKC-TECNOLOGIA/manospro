"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  Download,
  PlusSquare,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from "lucide-react";
import { useLocale } from "@/features/i18n/LocaleContext";
import { usePwa } from "@/features/pwa/PwaContext";
import { ManosProLogo } from "@/components/ui/ManosProLogo";
import { Button } from "@/components/ui/Button";

const SUPPRESSED_BANNER_PREFIXES = [
  "/entrar",
  "/cadastro",
  "/redefinir-senha",
  "/admin",
  "/offline",
];

export function PwaRuntimeUI() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const {
    isStandalone,
    isOffline,
    canPromptInstall,
    isIosSafari,
    isInstallBannerDismissed,
    isIosGuideOpen,
    hasUpdate,
    isUpdating,
    triggerInstall,
    closeIosGuide,
    dismissInstallBanner,
    applyUpdate,
    dismissUpdateBanner,
  } = usePwa();

  const isPortuguese = locale === "pt-BR";
  const closeIosBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isIosGuideOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    closeIosBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeIosGuide();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      prevFocus?.focus?.();
    };
  }, [isIosGuideOpen, closeIosGuide]);

  const isSuppressedRoute = SUPPRESSED_BANNER_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isProfileDetailRoute =
    pathname.startsWith("/profissionais/") && pathname !== "/profissionais";

  const showInstallBanner =
    !isStandalone &&
    !isInstallBannerDismissed &&
    !isSuppressedRoute &&
    !hasUpdate &&
    (canPromptInstall || isIosSafari);

  // Eleva banners flutuantes no mobile quando há barra fixa inferior no perfil
  const floatingBottomClass = isProfileDetailRoute
    ? "bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-5"
    : "bottom-[calc(1rem+env(safe-area-inset-bottom))] lg:bottom-5";

  return (
    <>
      {/* Aviso discreto de perda de conexão — não limpa formulários ou rascunhos */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-[#E5A49B] bg-[#FDF2F0] px-4 py-2 text-center text-xs font-semibold text-[#8C2115]"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isPortuguese
                ? "Você está sem conexão com a internet. Algumas funções exigem rede ativa."
                : "Estás sin conexión a internet. Algunas funciones requieren conexión activa."}
            </span>
          </span>
        </div>
      )}

      {/* Aviso controlado de nova versão do Service Worker */}
      {hasUpdate && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-x-3 z-40 mx-auto max-w-md rounded-2xl border border-[#3A4048] bg-[#24272B] p-4 text-white shadow-2xl sm:inset-x-auto sm:right-5 sm:mx-0 ${floatingBottomClass}`}
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F28C28]/15 text-[#F28C28]">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-white">
                {isPortuguese
                  ? "Nova versão disponível"
                  : "Nueva versión disponible"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#CFCAC0]">
                {isPortuguese
                  ? "Atualize para usar as melhorias mais recentes do ManosPro."
                  : "Actualizá para usar las mejoras más recientes de ManosPro."}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isUpdating}
                  onClick={applyUpdate}
                >
                  {isPortuguese ? "Atualizar agora" : "Actualizar ahora"}
                </Button>
                <button
                  type="button"
                  onClick={dismissUpdateBanner}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#C4BEB4] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
                >
                  {isPortuguese ? "Depois" : "Más tarde"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Convite contextual para instalar a PWA (Android / Desktop Chromium / iOS Safari) */}
      {showInstallBanner && (
        <aside
          aria-label={
            isPortuguese
              ? "Instalar aplicativo ManosPro"
              : "Instalar aplicación ManosPro"
          }
          className={`fixed inset-x-3 z-40 mx-auto max-w-md rounded-2xl border border-[#DFD8CC] bg-white p-4 shadow-xl sm:inset-x-auto sm:right-5 sm:mx-0 ${floatingBottomClass}`}
        >
          <div className="flex items-start gap-3">
            <ManosProLogo variant="light-on-dark" size="xs" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-[#24272B]">
                {isPortuguese
                  ? "Instale o ManosPro no seu aparelho"
                  : "Instalá ManosPro en tu dispositivo"}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#565C64]">
                {canPromptInstall
                  ? isPortuguese
                    ? "Acesso rápido pela tela inicial em tela cheia, como um aplicativo."
                    : "Acceso rápido desde tu pantalla de inicio en pantalla completa, como una app."
                  : isPortuguese
                    ? "Adicione à Tela de Início do iPhone para abrir o ManosPro com um toque."
                    : "Agregalo a la Pantalla de Inicio de tu iPhone para abrir ManosPro en un toque."}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={
                    canPromptInstall ? (
                      <Download className="h-3.5 w-3.5" />
                    ) : (
                      <Smartphone className="h-3.5 w-3.5" />
                    )
                  }
                  onClick={() => void triggerInstall()}
                >
                  {canPromptInstall
                    ? isPortuguese
                      ? "Instalar app"
                      : "Instalar app"
                    : isPortuguese
                      ? "Como instalar"
                      : "Cómo instalar"}
                </Button>
                <button
                  type="button"
                  onClick={dismissInstallBanner}
                  className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#565C64] transition-colors hover:text-[#24272B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
                >
                  {isPortuguese ? "Agora não" : "Ahora no"}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissInstallBanner}
              aria-label={isPortuguese ? "Fechar aviso de instalação" : "Cerrar aviso de instalación"}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#565C64] transition-colors hover:bg-[#F7F4EE] hover:text-[#24272B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>
      )}

      {/* Modal de instrução guiada para instalação no iOS (Safari) */}
      {isIosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-dialog-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#111316]/75 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xs sm:items-center"
          onClick={closeIosGuide}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#DFD8CC] bg-white p-5 text-[#24272B] shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ManosProLogo variant="light-on-dark" size="xs" />
                <div>
                  <h2
                    id="ios-install-dialog-title"
                    className="text-base font-extrabold text-[#24272B]"
                  >
                    {isPortuguese
                      ? "Instalar ManosPro no iPhone"
                      : "Instalar ManosPro en iPhone"}
                  </h2>
                  <p className="text-xs text-[#565C64]">
                    {isPortuguese
                      ? "Direto pelo Safari, sem ocupar espaço extra."
                      : "Directo desde Safari, sin ocupar espacio extra."}
                  </p>
                </div>
              </div>
              <button
                ref={closeIosBtnRef}
                type="button"
                onClick={closeIosGuide}
                aria-label={isPortuguese ? "Fechar instruções" : "Cerrar instrucciones"}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#565C64] hover:bg-[#F7F4EE] hover:text-[#24272B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="mt-4 space-y-3 text-sm text-[#3D4249]">
              <li className="flex items-start gap-3 rounded-xl border border-[#ECE6DC] bg-[#FAF8F4] p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#24272B] text-white">
                  <Share className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-[#24272B]">
                    {isPortuguese
                      ? "1. Toque em Compartilhar"
                      : "1. Tocá en Compartir"}
                  </p>
                  <p className="mt-0.5 text-xs text-[#565C64]">
                    {isPortuguese
                      ? "Na barra inferior do Safari, toque no ícone de compartilhar."
                      : "En la barra inferior de Safari, tocá el ícono de compartir."}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-[#ECE6DC] bg-[#FAF8F4] p-3">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F28C28] text-[#1B1E22]">
                  <PlusSquare className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-bold text-[#24272B]">
                    {isPortuguese
                      ? '2. Selecione "Adicionar à Tela de Início"'
                      : '2. Elegí "Agregar a inicio"'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#565C64]">
                    {isPortuguese
                      ? 'Confirme tocando em "Adicionar" para abrir o ManosPro como aplicativo.'
                      : 'Confirmá tocando en "Agregar" para abrir ManosPro como aplicación.'}
                  </p>
                </div>
              </li>
            </ol>

            <div className="mt-5 flex justify-end">
              <Button size="sm" variant="graphite" onClick={closeIosGuide}>
                {isPortuguese ? "Entendi" : "Entendido"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PwaInstallActionButton({
  variant = "footer",
  onAfterClick,
}: {
  variant?: "footer" | "mobile-menu";
  onAfterClick?: () => void;
}) {
  const { locale } = useLocale();
  const { isStandalone, canPromptInstall, isIosSafari, triggerInstall } =
    usePwa();
  const isPortuguese = locale === "pt-BR";

  if (isStandalone || (!canPromptInstall && !isIosSafari)) {
    return null;
  }

  const label = isPortuguese ? "Instalar aplicativo" : "Instalar aplicación";

  if (variant === "mobile-menu") {
    return (
      <button
        type="button"
        onClick={() => {
          onAfterClick?.();
          void triggerInstall();
        }}
        className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-[#F28C28]/40 bg-[#F28C28]/12 px-3.5 text-sm font-bold text-[#F28C28] transition-colors hover:bg-[#F28C28] hover:text-[#1B1E22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void triggerInstall()}
      className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#F28C28]/45 bg-[#24272B] px-3.5 py-2 text-xs font-bold text-[#F7F4EE] transition-colors hover:border-[#F28C28] hover:bg-[#F28C28] hover:text-[#1B1E22] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]"
    >
      <Download className="h-3.5 w-3.5 text-[#F28C28] group-hover:text-[#1B1E22]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
