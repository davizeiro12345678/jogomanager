import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/provider";
import { featureMessages } from "@/i18n/feature-messages";
import { readConsent, saveConsent } from "@/lib/consent";

const consentCopy = {
  pt: {
    label: "Privacidade",
    description:
      "Usamos só o essencial para salvar seu jogo. Quer ajudar a melhorar o desempenho com dados anônimos?",
    more: "Saiba mais",
    accept: "Aceitar",
    essential: "Só o essencial",
    storageError:
      "Não foi possível salvar a escolha. A coleta opcional está desativada nesta página. Você pode tentar novamente ou continuar usando o jogo.",
  },
  en: {
    label: "Privacy",
    description:
      "We use only essentials to save your game. Help improve performance with anonymous data?",
    more: "Learn more",
    accept: "Accept",
    essential: "Essential only",
    storageError:
      "Your choice could not be saved. Optional collection is disabled on this page. You can retry or keep playing.",
  },
  es: {
    label: "Privacidad",
    description:
      "Solo usamos lo esencial para guardar tu juego. ¿Quieres ayudar a mejorar el rendimiento con datos anónimos?",
    more: "Más información",
    accept: "Aceptar",
    essential: "Solo lo esencial",
    storageError:
      "No se pudo guardar tu elección. La recopilación opcional está desactivada en esta página. Puedes volver a intentarlo o seguir jugando.",
  },
} as const;

/** Isolated from consent settings, Firebase push and data-export UI.
 * Every route needs the banner but not the entire preferences editor. */
/** Aviso discreto na primeira visita; some depois da escolha. */
export function ConsentBanner() {
  const { lang } = useT();
  const copy = featureMessages(lang, consentCopy);
  const bannerRef = useRef<HTMLDivElement>(null);
  // First-time visitors receive the question in SSR instead of a new LCP-sized
  // block after hydration. The head bootstrap hides it before first paint when
  // this browser already has a decision; hydration still reads the same store.
  const [open, setOpen] = useState(true);
  // SSR renders the question immediately, but decisions are not interactive
  // until the client has installed the persistence/event handlers.
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setOpen(readConsent().decidedAt === null);
    const close = () => {
      if (readConsent().decidedAt !== null) setOpen(false);
    };
    window.addEventListener("consent-changed", close);
    setReady(true);
    return () => window.removeEventListener("consent-changed", close);
  }, []);
  // Mobile uses normal document flow before the outlet. On desktop reserve
  // the actual height of the floating prompt, including text zoom and reflow.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (!open) {
      // React has now removed the prompt. The bootstrap is only for the first
      // paint and must not hide a future prompt after a reset or remount.
      document.getElementById("pfm-consent-bootstrap")?.remove();
      root.style.setProperty("--pfm-consent-height", "0px");
      return;
    }
    const banner = bannerRef.current;
    if (!banner) return;
    const body = document.body;
    const previous = body.style.paddingBottom;
    let baseline: string | null = null;
    let applied = false;
    const clearReservation = () => {
      if (applied) {
        body.style.paddingBottom = previous;
        applied = false;
      }
      root.style.setProperty("--pfm-consent-height", "0px");
    };
    const reserve = () => {
      if (getComputedStyle(banner).position !== "fixed") {
        clearReservation();
        return;
      }
      const height = banner.getBoundingClientRect().height;
      if (height <= 0) {
        clearReservation();
        return;
      }
      if (baseline === null) baseline = getComputedStyle(body).paddingBottom;
      body.style.paddingBottom = `calc(${baseline} + ${Math.ceil(height) + 24}px)`;
      root.style.setProperty("--pfm-consent-height", `${Math.ceil(height + 16)}px`);
      applied = true;
    };
    reserve();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reserve);
    observer?.observe(banner);
    window.addEventListener("resize", reserve);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", reserve);
      clearReservation();
    };
  }, [open]);
  if (!open) return null;
  const choose = (all: boolean) => {
    const saved = saveConsent({ analytics: all, telemetry: all });
    if (saved.decidedAt === null) {
      setStorageError(true);
      return;
    }
    setOpen(false);
  };
  return (
    <div
      ref={bannerRef}
      data-pfm-consent-banner
      role="dialog"
      aria-label={copy.label}
      aria-busy={!ready}
      className="relative z-40 mx-3 my-3 sm:pointer-events-none sm:fixed sm:inset-x-auto sm:end-4 sm:bottom-4 sm:mx-0 sm:my-0 sm:max-w-sm xl:max-w-md"
    >
      <div className="pointer-events-auto rounded-xl border border-border bg-card p-4 shadow-lg">
        <p className="text-sm text-muted-foreground">
          {copy.description}{" "}
          <a href="/privacidade" className="text-primary underline">
            {copy.more}
          </a>
        </p>
        {storageError && (
          <p role="alert" className="mt-2 text-xs text-muted-foreground">
            {copy.storageError}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!ready}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60"
            onClick={() => choose(true)}
          >
            {copy.accept}
          </button>
          <button
            type="button"
            disabled={!ready}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60"
            onClick={() => choose(false)}
          >
            {copy.essential}
          </button>
        </div>
      </div>
    </div>
  );
}
