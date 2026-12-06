"use client";

import * as React from "react";
import {
  usePwaInstallStore,
  type BeforeInstallPromptEvent,
} from "@/features/p2p-ledger/store/use-pwa-install-store";

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

function detectStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const standaloneMedia = window.matchMedia(
    "(display-mode: standalone)"
  ).matches;
  const iosStandalone =
    (window.navigator as NavigatorWithStandalone).standalone === true;
  return standaloneMedia || iosStandalone;
}

function detectIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIosDevice =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const isWebKit = /WebKit/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|OPiOS|EdgiOS/i.test(ua);
  return isIosDevice && isWebKit && !isOtherIosBrowser;
}

export function PwaProvider() {
  const setDeferredPrompt = usePwaInstallStore(
    (state) => state.setDeferredPrompt
  );
  const setIsInstalled = usePwaInstallStore((state) => state.setIsInstalled);
  const setIsIosSafari = usePwaInstallStore((state) => state.setIsIosSafari);

  React.useEffect(() => {
    const isStandalone = detectStandaloneMode();
    setIsInstalled(isStandalone);
    setIsIosSafari(detectIosSafari());

    // 1. Registrar Service Worker y detectar actualizaciones automáticamente al volver a la app
    let swRegistration: ServiceWorkerRegistration | null = null;
    let lastSwCheckAt = 0;
    let hasReloadedForUpdate = false;
    const hadControllerOnLoad =
      "serviceWorker" in navigator && Boolean(navigator.serviceWorker.controller);

    const handleControllerChange = () => {
      if (!hadControllerOnLoad || hasReloadedForUpdate) return;
      hasReloadedForUpdate = true;
      window.location.reload();
    };

    const handleVisibilityUpdate = () => {
      if (document.visibilityState !== "visible" || !swRegistration) return;
      const now = Date.now();
      if (now - lastSwCheckAt < 60_000) return;
      lastSwCheckAt = now;
      void swRegistration.update().catch(() => {});
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        handleControllerChange
      );
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          swRegistration = registration;
          lastSwCheckAt = Date.now();
          void registration.update().catch(() => {});
        })
        .catch(() => {
          // Ignorar fallo silencioso en contextos no seguros o navegación privada restrictiva
        });
      document.addEventListener("visibilitychange", handleVisibilityUpdate);
    }

    // 2. Capturar evento nativo de instalación en Android Chrome / Edge / Desktop
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const displayModeQuery = window.matchMedia("(display-mode: standalone)");
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setIsInstalled(true);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    displayModeQuery.addEventListener("change", handleDisplayModeChange);

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          handleControllerChange
        );
        document.removeEventListener("visibilitychange", handleVisibilityUpdate);
      }
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      displayModeQuery.removeEventListener("change", handleDisplayModeChange);
    };
  }, [setDeferredPrompt, setIsInstalled, setIsIosSafari]);

  return null;
}
