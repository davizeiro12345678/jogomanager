import { Check } from "lucide-react";
import { type ReactNode, useId } from "react";

import { cn } from "@/lib/utils";

export interface Choice<Value> {
  value: Value;
  title: ReactNode;
  hint?: ReactNode;
}

/**
 * One of a few options, kept as soon as it is pressed. While a save is on its
 * way the buttons stay focusable and ignore presses: a disabled button would
 * throw the keyboard back to the top of the page.
 */
export function ChoiceGroup<Value extends string | number>({
  label,
  options,
  value,
  onChange,
  locked = false,
  repeatable = false,
  compact = false,
  className,
}: {
  label: string;
  options: readonly Choice<Value>[];
  value: Value | undefined;
  onChange: (value: Value) => void;
  locked?: boolean;
  /** Pressing the current option applies it once more, instead of nothing. */
  repeatable?: boolean;
  /** Short words side by side instead of a card for each option. */
  compact?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={cn("choice-group", className)}>
      <p id={id} className="choice-label">
        {label}
      </p>
      <div className={compact ? "choice-row" : "choice-cards"}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            aria-disabled={locked || undefined}
            onClick={() => {
              if (!locked && (repeatable || option.value !== value)) onChange(option.value);
            }}
          >
            <span>
              {option.title}
              {compact ? null : <Check size={16} aria-hidden="true" />}
            </span>
            {option.hint ? <small>{option.hint}</small> : null}
          </button>
        ))}
      </div>
    </div>
  );
}
