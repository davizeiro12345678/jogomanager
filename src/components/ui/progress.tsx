import type { CSSProperties } from "react";

import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { cn } from "@/lib/utils";

/**
 * The one progress bar. `value={null}` means the amount is not known yet: the
 * strip travels along the track and no number is announced. The fill is scaled,
 * never resized, so an update does not lay the page out again.
 */
export function Progress({
  value,
  max = 100,
  tone,
  valueText,
  className,
  ...naming
}: {
  value: number | null;
  max?: number;
  tone?: Tone | undefined;
  valueText?: string;
  className?: string;
} & ({ "aria-label": string } | { "aria-labelledby": string })) {
  const waiting = value === null || !Number.isFinite(value);
  const amount = waiting ? 0 : Math.max(0, Math.min(max, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={waiting ? undefined : Math.round(amount)}
      aria-valuetext={waiting ? undefined : valueText}
      aria-busy={waiting || undefined}
      className={cn("hud-bar w-full", tone && toneClass[tone], className)}
      {...naming}
    >
      <div
        className={cn("hud-bar-fill", waiting && "hud-bar-waiting")}
        style={{ "--value": max > 0 ? amount / max : 0 } as CSSProperties}
      />
    </div>
  );
}
