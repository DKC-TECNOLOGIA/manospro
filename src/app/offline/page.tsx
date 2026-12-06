import type { Metadata } from "next";
import { OfflinePageClient } from "@/features/pwa/OfflinePageClient";

export const metadata: Metadata = {
  title: "Sem conexão",
  description:
    "Conexão indisponível no momento. Reconecte-se para continuar usando o ManosPro.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return <OfflinePageClient />;
}
