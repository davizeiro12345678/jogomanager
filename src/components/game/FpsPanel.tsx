import { useEffect, useRef, useState } from "react";
import { Activity, Check, Copy } from "lucide-react";

import { fpsMeter, type FpsSample } from "@/game/fps-meter";
import { fpsReport } from "@/game/fps-report";
import { useT } from "@/i18n/provider";
import { fpsCopy } from "@/i18n/fps-copy";

const EMPTY: FpsSample = { now: 0, avg: 0, worst: 0, low1: 0, seconds: 0 };

function tone(v: number) {
  if (v >= 50) return "text-success";
  if (v >= 30) return "text-warning";
  return "text-danger";
}

/**
 * Painel de quadros por segundo medido no aparelho do jogador.
 * Fica recolhido por padrão e pode ser copiado para diagnóstico.
 */
export function FpsPanel({
  quality,
  detail,
  active = true,
  source = "raf",
  measurementKey = quality,
  phase = "match",
}: {
  quality: string;
  detail?: Record<string, string | number>;
  active?: boolean;
  source?: "raf" | "rendered";
  measurementKey?: string;
  phase?: string;
}) {
  const { lang } = useT();
  const copy = fpsCopy(lang);
  const epoch = `${source}:${measurementKey}:${active}`;
  const [measured, setMeasured] = useState({ epoch: "", sample: EMPTY });
  const sample = active && measured.epoch === epoch ? measured.sample : EMPTY;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const detailRef = useRef(detail);
  detailRef.current = detail;

  useEffect(() => {
    fpsMeter.stop();
    fpsMeter.reset();
    if (!active) return;
    const off = fpsMeter.subscribe((next) => setMeasured({ epoch, sample: next }));
    fpsMeter.start(source, { key: measurementKey, phase, quality });
    return () => {
      off();
      fpsMeter.stop();
    };
  }, [active, source, measurementKey, phase, quality, epoch]);

  async function copyResult() {
    const text = fpsReport(
      sample,
      {
        [copy.preset]: sample.quality ?? quality,
        [copy.phase]: sample.phase ?? phase,
        ...(detailRef.current ?? {}),
      },
      lang,
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="pointer-events-auto rounded-xl bg-black/75 p-2 text-white ring-1 ring-white/10">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 text-start"
      >
        <Activity size={13} className="opacity-70" aria-hidden />
        <span className={`tabular font-display text-sm ${tone(sample.now)}`}>
          {sample.now || "--"}
        </span>
        <span className="text-xs text-white/75">fps</span>
      </button>

      {open ? (
        <div className="mt-2 space-y-1 text-xs text-white/85">
          <p role="status" aria-live="polite">
            {copy.average} <strong className={tone(sample.avg)}>{sample.avg || "--"}</strong> ·{" "}
            {copy.worstSecond}{" "}
            <strong className={tone(sample.worst)}>{sample.worst || "--"}</strong> ·{" "}
            {copy.onePercentLow}{" "}
            <strong className={tone(sample.low1)}>{sample.low1 || "--"}</strong>
          </p>
          <p className="text-white/75">
            {active
              ? source === "rendered"
                ? copy.renderedWindow(sample.seconds, sample.quality ?? quality)
                : copy.rafWindow(sample.seconds)
              : copy.suspended}
          </p>
          <button
            type="button"
            onClick={() => void copyResult()}
            disabled={!active || !sample.frames}
            className="mt-1 flex min-h-11 items-center gap-2 rounded-lg bg-white/10 px-3 text-xs hover:bg-white/20"
          >
            {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
            {copied ? copy.copied : copy.copyResult}
          </button>
        </div>
      ) : null}
    </div>
  );
}
