"use client";

import React from "react";
import { Home, RefreshCw, WifiOff } from "lucide-react";
import { useLocale } from "@/features/i18n/LocaleContext";
import { ManosProLogo } from "@/components/ui/ManosProLogo";
import { Button } from "@/components/ui/Button";

export function OfflinePageClient() {
  const { locale } = useLocale();
  const isPortuguese = locale === "pt-BR";
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- A full navigation lets the Service Worker handle the offline fallback.
  const navigateHome = () => window.location.assign("/");

  return (
    <div className="mx-auto flex min-h-[68vh] max-w-xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full rounded-2xl border border-[#DFD8CC] bg-white p-7 text-center shadow-xs sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#24272B] text-[#F28C28] shadow-xs">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="mt-4 flex items-center justify-center gap-2">
          <ManosProLogo variant="dark-on-light" size="xs" />
          <span className="text-base font-extrabold tracking-tight text-[#24272B]">
            Manos<span className="text-[#F28C28]">Pro</span>
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#24272B]">
          {isPortuguese
            ? "Você está sem conexão agora"
            : "No tenés conexión en este momento"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#565C64]">
          {isPortuguese
            ? "Para consultar perfis atualizados, enviar mensagens ou solicitar orçamentos, é necessária conexão ativa com a internet."
            : "Para consultar perfiles actualizados, enviar mensajes o pedir presupuestos necesitás conexión activa a internet."}
        </p>

        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button
            variant="primary"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => window.location.reload()}
          >
            {isPortuguese ? "Tentar novamente" : "Intentar de nuevo"}
          </Button>
          <button
            type="button"
            onClick={navigateHome}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#CFC6B8] bg-[#F7F4EE] px-5 text-sm font-semibold text-[#24272B] transition-colors hover:border-[#24272B]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>{isPortuguese ? "Ir ao início" : "Ir al inicio"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
