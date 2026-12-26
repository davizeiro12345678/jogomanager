import { useId } from "react";
import "./range-field.css";

/** A slider that says its value beside its name, and to screen readers too. */
export function RangeField({
  label,
  value,
  text,
  hint,
  description,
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
  /** What the control changes, below it and read after its value. */
  description?: string;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="range-field">
      <p>
        <label htmlFor={id}>{label}</label>
        <span>
          <strong>{text}</strong>
          {hint ? <span> · {hint}</span> : null}
        </span>
      </p>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={text}
        aria-describedby={description ? `${id}-about` : undefined}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {description ? <p id={`${id}-about`}>{description}</p> : null}
    </div>
  );
}
