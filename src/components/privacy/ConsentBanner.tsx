import { useEffect, useState } from "react";
import { readConsent, saveConsent } from "@/lib/consent";

/** Isolated from consent settings, Firebase push and data-export UI.
 * Every route needs the banner but not the entire preferences editor. */
/** Aviso discreto na primeira visita; some depois da escolha. */
export function ConsentBanner() {
  // First-time visitors receive the question in SSR instead of a new LCP-sized
  // block after hydration. The head bootstrap hides it before first paint when
  // this browser already has a decision; hydration still reads the same store.
  const [open, setOpen] = useState(true);
  // SSR renders the question immediately, but decisions are not interactive
  // until the client has installed the persistence/event handlers.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setOpen(readConsent().decidedAt === null);
    const close = () => setOpen(false);
    window.addEventListener("consent-changed", close);
    setReady(true);
    return () => window.removeEventListener("consent-changed", close);
  }, []);
  // Enquanto o aviso está aberto ele reserva espaço no fim da página: sem isso
  // ele cobria os botões do rodapé (ex.: "Jogar" na partida rápida) no celular.
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!open) {
      // React has now removed the prompt. The bootstrap is only for the first
      // paint and must not hide a future prompt after a reset or remount.
      document.getElementById("pfm-consent-bootstrap")?.remove();
      return;
    }
    const previous = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "11rem";
    return () => {
      document.body.style.paddingBottom = previous;
    };
  }, [open]);
  if (!open) return null;
  const choose = (all: boolean) => {
    saveConsent({ analytics: all, telemetry: all });
    setOpen(false);
  };
  return (
    <div
      data-pfm-consent-banner
      role="dialog"
      aria-label="Privacidade"
      aria-busy={!ready}
      className="pointer-events-none fixed inset-x-3 bottom-3 z-40 mx-auto max-w-lg"
    >
      <div className="pointer-events-auto rounded-xl border border-border bg-card p-4 shadow-lg">
        <p className="text-sm text-muted-foreground">
          Usamos só o essencial para salvar seu jogo. Quer ajudar a melhorar o desempenho com dados
          anônimos?{" "}
          <a href="/privacidade" className="text-primary underline">
            Saiba mais
          </a>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!ready}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60"
            onClick={() => choose(true)}
          >
            Aceitar
          </button>
          <button
            type="button"
            disabled={!ready}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-60"
            onClick={() => choose(false)}
          >
            Só o essencial
          </button>
        </div>
      </div>
    </div>
  );
}
