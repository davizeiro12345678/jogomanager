import { useEffect } from "react";

/** Registra o service worker (jogo instalável e utilizável sem internet). */
export function useServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const host = window.location.hostname;
    const isPreview =
      import.meta.env.DEV ||
      host === "lovableproject.com" ||
      host.endsWith(".lovableproject.com") ||
      host.includes("-preview--");
    if (isPreview) {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister())),
        );
      return;
    }
    const id = window.setTimeout(() => {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(id);
  }, []);
}
