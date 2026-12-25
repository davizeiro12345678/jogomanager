import { useId, type ReactNode } from "react";

import { toneFor } from "@/components/ui/hud-tone";
import { Progress } from "@/components/ui/progress";

/** A condition from 0 to 100: the number is always written beside the bar. */
export function Bar({ label, value }: { label: string; value: number }) {
  const id = useId();
  const score = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="athlete-bar">
      <span id={id}>{label}</span>
      <b>{score}</b>
      <Progress value={score} tone={toneFor(score)} aria-labelledby={id} />
    </div>
  );
}

/** Figures in ruled rows: what it is on one side, how much on the other. */
export function Facts({ rows }: { rows: readonly (readonly [label: string, value: ReactNode])[] }) {
  return (
    <dl className="athlete-facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
