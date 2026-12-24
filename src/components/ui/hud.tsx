/**
 * HUD analítico — peças visuais compartilhadas por todas as telas do jogo.
 *
 * Todas as cores saem de tokens semânticos (`--hud-tone`, definido pelas
 * classes `tone-good`/`tone-warn`/`tone-bad`/`tone-neutral`), para que o
 * mesmo componente sirva a qualquer seção sem cor fixa no código.
 */
import { useEffect, useId, useRef, useState } from "react";

import { Tone, toneClass } from "@/components/ui/hud-tone";
import { Progress } from "@/components/ui/progress";
import { prefersReducedMotion, watchReducedMotion } from "@/game/device";
import { cn } from "@/lib/utils";

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    // The game's own motion setting counts too, not only the system's.
    setReduced(prefersReducedMotion());
    return watchReducedMotion(setReduced);
  }, []);
  return reduced;
}

/** Número que conta até o valor final quando muda. */
function CountUp({
  value,
  decimals = 0,
  format,
  duration = 650,
  className,
}: {
  value: number;
  decimals?: number;
  format?: (n: number) => string;
  duration?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(from + (value - from) * eased);
      if (p < 1) rafRef.current = requestAnimationFrame(step);
      else fromRef.current = value;
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, duration, reduced]);

  const text = format ? format(shown) : shown.toFixed(decimals);
  return <span className={cn("hud-num", className)}>{text}</span>;
}

/** Cartão de vidro com borda que reage ao desempenho. */
export function HudCard({
  title,
  tone = "neutral",
  badge,
  action,
  className,
  bodyClassName,
  interactive = true,
  children,
}: {
  title?: string;
  tone?: Tone;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  interactive?: boolean;
  children: React.ReactNode;
}) {
  const titleId = title ? `title-${title.toLowerCase().replace(/\s+/g, "-")}` : undefined;
  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "hud-card p-4 sm:p-5",
        toneClass[tone],
        interactive && "hud-card-interactive",
        className,
      )}
    >
      {(title || badge || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          {title ? (
            <h2 id={titleId} className="hud-label">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            {badge}
            {action}
          </div>
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** Etiqueta pequena no tom do cartão. */
export function HudChip({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "hud-chip hud-num border-tone rounded-full border px-2 py-1 text-xs font-bold uppercase tracking-wider text-tone",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Barra de progresso com rótulo e valor. `value={null}`: ainda não se sabe. */
export function HudBar({
  label,
  value,
  suffix = "%",
  tone,
}: {
  label: string;
  value: number | null;
  suffix?: string;
  tone?: Tone;
}) {
  const id = useId();
  const pct = value === null ? null : Math.max(0, Math.min(100, value));
  return (
    <div className={cn("space-y-2", tone && toneClass[tone])}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span id={id} className="text-muted-foreground">
          {label}
        </span>
        <span className="hud-num font-bold text-tone" aria-hidden="true">
          {pct === null ? "—" : <CountUp value={pct} />}
          {pct === null ? "" : suffix}
        </span>
      </div>
      <Progress
        value={pct}
        aria-labelledby={id}
        {...(pct === null ? {} : { valueText: `${Math.round(pct)}${suffix}` })}
      />
    </div>
  );
}

/** Micrográfico de linha para qualquer série numérica. */
export function Sparkline({
  data,
  width = 96,
  height = 28,
  className,
  filled = true,
}: {
  data: number[];
  width?: number;
  height?: number;
  className?: string;
  filled?: boolean;
}) {
  if (data.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className={cn("overflow-visible", className)}
        aria-hidden
      >
        <line
          x1={0}
          y1={height / 2}
          x2={width}
          y2={height / 2}
          stroke="currentColor"
          strokeOpacity={0.25}
          strokeDasharray="3 3"
        />
      </svg>
    );
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / span) * (height - 4) - 2;
    return [x, y] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const last = pts[pts.length - 1]!;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn("text-tone overflow-visible", className)}
      aria-hidden
    >
      {filled && <path d={area} fill="currentColor" fillOpacity={0.14} />}
      <path d={line} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={2.4} fill="currentColor" />
    </svg>
  );
}

/** Micrográfico de barras (gols por jogo, receitas etc.). */
export function SparkBars({
  data,
  height = 34,
  className,
}: {
  data: number[];
  height?: number;
  className?: string;
}) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d)));
  return (
    <div className={cn("flex items-end gap-1", className)} style={{ height }} aria-hidden>
      {data.map((v, i) => (
        <div
          key={i}
          className={cn(
            "flex-1 rounded-t-sm",
            v < 0 ? "bg-destructive/50" : "bg-tone",
            i === data.length - 1 ? "opacity-100" : "opacity-55",
          )}
          style={{ height: `${Math.max(6, (Math.abs(v) / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

/** Valor grande com rótulo, usado em faixas de estatística. */
export function HudStat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
}) {
  return (
    <div className={cn("min-w-0", tone && toneClass[tone])}>
      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="hud-num mt-0.5 truncate text-xl font-bold text-foreground">{value}</div>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
