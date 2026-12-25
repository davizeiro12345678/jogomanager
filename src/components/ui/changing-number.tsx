import { useState, type CSSProperties } from "react";

import { cn } from "@/lib/utils";

/**
 * A number that says which way it went. The new value is there at once, for the
 * eye and for a screen reader; it only settles from below when it grew and from
 * above when it fell. The first value of a screen does not move.
 */
export function ChangingNumber({
  value,
  format = String,
  className,
}: {
  value: number;
  format?: (value: number) => string;
  className?: string;
}) {
  const [shown, setShown] = useState<{ value: number; from?: string }>({ value });
  if (!Object.is(shown.value, value))
    setShown({ value, from: value > shown.value ? "60%" : "-60%" });
  return (
    <span
      key={value}
      className={cn("tabular inline-block", shown.from && "animate-in fade-in-50", className)}
      style={shown.from ? ({ "--tw-enter-translate-y": shown.from } as CSSProperties) : undefined}
    >
      {format(value)}
    </span>
  );
}
