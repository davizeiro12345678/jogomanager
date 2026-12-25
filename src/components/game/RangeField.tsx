import { useId } from "react";

/** A slider that says its value beside its name, and to screen readers too. */
export function RangeField({
  label,
  value,
  text,
  hint,
  min,
  max,
  step = 1,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  /** The value as it should be read, such as "€12,5M". */
  text: string;
  hint?: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <span>
          <strong className="font-mono">{text}</strong>
          {hint ? <span className="text-muted-foreground"> · {hint}</span> : null}
        </span>
      </p>
      <input
        id={id}
        type="range"
        className="h-11 w-full cursor-pointer accent-primary"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
