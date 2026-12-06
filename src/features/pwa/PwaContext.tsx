"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  hasPendingUpdate,
  shouldReloadOnControllerChange,
  trackInstallingWorker,
} from "./swLifecycle.js";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = "manospro.pwa.install-dismissed.v1";
const DISMISS_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 dias
const dismissSubscribers = new Set<() => void>();
let fallbackDismissedUntil = 0;

function readDismissedUntil(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return fallbackDismissedUntil;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return fallbackDismissedUntil;
  }
}

function getIsDismissedClient(): boolean {
  return readDismissedUntil() > Date.now();
}

function getIsDismissedServer(): boolean {
  return true; // Evita flash do banner durante SSR/hidratação inicial
}

function subscribeDismissed(cb: () => void) {
  dismissSubscribers.add(cb);
  const onStorage = (event: StorageEvent) => {
    if (event.key === DISMISS_STORAGE_KEY || event.key === null) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    dismissSubscribers.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

function writeDismissed() {
  const until = Date.now() + DISMISS_TTL_MS;
  fallbackDismissedUntil = until;
  try {
    window.localStorage.setItem(DISMISS_STORAGE_KEY, String(until));
  } catch {
    // Mantém dispensa em memória se o storage estiver indisponível
  }
  dismissSubscribers.forEach((notify) => notify());
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

function getOfflineClient(): boolean {
  return typeof navigator !== "undefined" ? !navigator.onLine : false;
}

function getFalseServer(): boolean {
  return false;
}

function subscribeStandalone(cb: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getStandaloneClient(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function subscribeNoop() {
  return () => {};
}

function getIosSafariClient(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  // Evita exibir guia de Safari em navegadores alternativos no iOS quando não aplicável
  const isCriOS = /CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
  return isIosDevice && !isCriOS;
}

interface PwaContextValue {
  isStandalone: boolean;
  isOffline: boolean;
  canPromptInstall: boolean;
  isIosSafari: boolean;
  isInstallBannerDismissed: boolean;
  isIosGuideOpen: boolean;
  hasUpdate: boolean;
  isUpdating: boolean;
  triggerInstall: () => Promise<"accepted" | "dismissed" | "ios-guide" | "unavailable">;
  openIosGuide: () => void;
  closeIosGuide: () => void;
  dismissInstallBanner: () => void;
  applyUpdate: () => void;
  dismissUpdateBanner: () => void;
}

const PwaContext = createContext<PwaContextValue | null>(null);

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getStandaloneClient,
    getFalseServer
  );
  const isOffline = useSyncExternalStore(
    subscribeOnline,
    getOfflineClient,
    getFalseServer
  );
  const isIosSafari = useSyncExternalStore(
    subscribeNoop,
    getIosSafariClient,
    getFalseServer
  );
  const isInstallBannerDismissed = useSyncExternalStore(
    subscribeDismissed,
    getIsDismissedClient,
    getIsDismissedServer
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosGuideOpen, setIsIosGuideOpen] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [isUpdateDismissed, setIsUpdateDismissed] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const hasReloadedForUpdateRef = useRef(false);
  const updateAcceptedRef = useRef(false);

  // Captura o evento beforeinstallprompt (Android / Desktop Chromium)
  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsIosGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // Registra o Service Worker em produção e observa atualizações sem skipWaiting agressivo
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let isActive = true;
    let registrationRef: ServiceWorkerRegistration | null = null;
    let installingWorkerRef: ServiceWorker | null = null;
    let stopTrackingInstallingWorker: (() => void) | null = null;

    const handleControllerChange = () => {
      if (
        !shouldReloadOnControllerChange(
          updateAcceptedRef.current,
          hasReloadedForUpdateRef.current
        )
      ) {
        return;
      }
      hasReloadedForUpdateRef.current = true;
      updateAcceptedRef.current = false;
      window.location.reload();
    };

    const onWorkerPending = (worker: ServiceWorker) => {
      if (!isActive) return;
      setWaitingWorker(worker);
      setIsUpdateDismissed(false);
    };

    const trackCurrentInstallingWorker = () => {
      const worker = registrationRef?.installing ?? null;
      if (!worker || worker === installingWorkerRef) return;

      stopTrackingInstallingWorker?.();
      installingWorkerRef = worker;
      stopTrackingInstallingWorker = trackInstallingWorker(
        worker,
        () => Boolean(navigator.serviceWorker.controller),
        onWorkerPending
      );
    };

    const showPendingWorker = (registration: ServiceWorkerRegistration) => {
      const worker = hasPendingUpdate(
        registration,
        () => Boolean(navigator.serviceWorker.controller)
      );
      if (worker) {
        setWaitingWorker(worker);
        setIsUpdateDismissed(false);
      }
    };

    const onUpdateFound = () => {
      trackCurrentInstallingWorker();
    };

    const checkForUpdates = () => {
      if (document.visibilityState === "visible") {
        registrationRef?.update().catch(() => undefined);
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );
    document.addEventListener("visibilitychange", checkForUpdates);

    navigator.serviceWorker
      .register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      })
      .then((registration) => {
        if (!isActive) return;
        registrationRef = registration;

        registration.addEventListener("updatefound", onUpdateFound);
        // updatefound may have fired before register() resolved; inspect both states now.
        showPendingWorker(registration);
        trackCurrentInstallingWorker();
      })
      .catch(() => {
        // Falha no registro do SW nunca deve quebrar o uso normal da aplicação web
      });

    return () => {
      isActive = false;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
      document.removeEventListener("visibilitychange", checkForUpdates);
      registrationRef?.removeEventListener("updatefound", onUpdateFound);
      stopTrackingInstallingWorker?.();
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isStandalone) return "unavailable" as const;

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
          return "accepted" as const;
        }
        return "dismissed" as const;
      } catch {
        return "unavailable" as const;
      }
    }

    if (isIosSafari) {
      setIsIosGuideOpen(true);
      return "ios-guide" as const;
    }

    return "unavailable" as const;
  }, [deferredPrompt, isIosSafari, isStandalone]);

  const openIosGuide = useCallback(() => setIsIosGuideOpen(true), []);
  const closeIosGuide = useCallback(() => setIsIosGuideOpen(false), []);
  const dismissInstallBanner = useCallback(() => writeDismissed(), []);

  const applyUpdate = useCallback(() => {
    if (!waitingWorker) return;
    updateAcceptedRef.current = true;
    setIsUpdating(true);
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const dismissUpdateBanner = useCallback(() => setIsUpdateDismissed(true), []);

  const value = useMemo<PwaContextValue>(
    () => ({
      isStandalone,
      isOffline,
      canPromptInstall: Boolean(deferredPrompt) && !isStandalone,
      isIosSafari: isIosSafari && !isStandalone,
      isInstallBannerDismissed,
      isIosGuideOpen,
      hasUpdate: Boolean(waitingWorker) && !isUpdateDismissed,
      isUpdating,
      triggerInstall,
      openIosGuide,
      closeIosGuide,
      dismissInstallBanner,
      applyUpdate,
      dismissUpdateBanner,
    }),
    [
      isStandalone,
      isOffline,
      deferredPrompt,
      isIosSafari,
      isInstallBannerDismissed,
      isIosGuideOpen,
      waitingWorker,
      isUpdateDismissed,
      isUpdating,
      triggerInstall,
      openIosGuide,
      closeIosGuide,
      dismissInstallBanner,
      applyUpdate,
      dismissUpdateBanner,
    ]
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

export function usePwa(): PwaContextValue {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwa must be used within PwaProvider");
  }
  return ctx;
}
