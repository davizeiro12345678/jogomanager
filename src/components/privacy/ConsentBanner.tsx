import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { useT } from "@/i18n/provider";
import { featureMessageLanguage, featureMessages } from "@/i18n/feature-messages";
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
  useEffect(() => {
    // React has now removed the notice. The bootstrap is only for the first
    // paint and must not hide a future notice after a reset or remount.
    if (!open) document.getElementById("pfm-consent-bootstrap")?.remove();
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
  // The server always sends the Portuguese text and the reader's language comes
  // with hydration. That first text keeps its room underneath the translation:
  // a sentence one line shorter would pull the whole page up.
  const translated = featureMessageLanguage(lang) !== "pt";
  // A strip at the top of every page, in the flow: it pushes the page down
  // instead of covering part of it, at any width. It has no position at all, so
  // an offset meant for the old floating notice cannot move it.
  return (
    <div
      data-pfm-consent-banner
      role="region"
      aria-label={copy.label}
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      aria-busy={!ready}
      className="border-b border-border bg-card"
    >
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 py-2">
        <div className="grid text-sm text-muted-foreground">
          <p className="col-start-1 row-start-1">
            {copy.description}{" "}
            <a href="/privacidade" className="text-primary underline underline-offset-4">
              {copy.more}
            </a>
          </p>
          {translated && (
            <p aria-hidden="true" className="invisible col-start-1 row-start-1">
              {consentCopy.pt.description} {consentCopy.pt.more}
            </p>
          )}
          {storageError && (
            <p role="alert" className="mt-1 text-foreground">
              {copy.storageError}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!ready}
            className={buttonVariants()}
            onClick={() => choose(true)}
          >
            {copy.accept}
          </button>
          <button
            type="button"
            disabled={!ready}
            className={buttonVariants({ variant: "outline" })}
            onClick={() => choose(false)}
          >
            {copy.essential}
          </button>
        </div>
      </div>
    </div>
  );
}
