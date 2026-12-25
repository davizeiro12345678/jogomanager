import { Check } from "lucide-react";
import { useEffect, useRef } from "react";

import { Progress } from "@/components/ui/progress";
import { featureMessages, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import "./creation-steps.css";

const MESSAGES = {
  pt: { steps: "Etapas da criação", progress: "Progresso da criação", at: "Etapa {n} de {total}" },
  en: { steps: "Creation steps", progress: "Creation progress", at: "Step {n} of {total}" },
  es: { steps: "Etapas de la creación", progress: "Progreso", at: "Etapa {n} de {total}" },
};

/** Navigation is presentation-only; each creator owns validation and unlocked steps. */
export function CreationSteps({
  labels,
  current,
  furthest,
  onSelect,
  disabled = false,
  className,
}: {
  labels: readonly string[];
  current: number;
  furthest: number;
  onSelect: (index: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const { lang } = useT();
  const text = featureMessages(lang, MESSAGES);
  return (
    <nav className={cn("creation-steps", className)} aria-label={text.steps}>
      <ol>
        {labels.map((label, index) => (
          <li key={label}>
            {/* On a phone only the current step is spelled out; the name stays for everyone. */}
            <button
              type="button"
              aria-label={`${index + 1}. ${label}`}
              aria-current={current === index ? "step" : undefined}
              disabled={disabled || index > furthest}
              onClick={() => onSelect(index)}
            >
              <span aria-hidden="true">
                {index < furthest && index !== current ? <Check size={16} /> : index + 1}
              </span>
              <b>{label}</b>
            </button>
          </li>
        ))}
      </ol>
      <Progress
        value={current + 1}
        max={labels.length}
        aria-label={text.progress}
        valueText={fillMessage(text.at, { n: current + 1, total: labels.length })}
      />
    </nav>
  );
}

/** The question of the step. Changing step takes the reader straight to it. */
export function StepHeading({
  step,
  total,
  title,
  hint,
  className,
}: {
  step: number;
  total: number;
  title: string;
  hint?: string;
  className?: string;
}) {
  const { lang } = useT();
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [step]);
  return (
    <header className={cn("creation-step-heading", className)}>
      <p>{fillMessage(featureMessages(lang, MESSAGES).at, { n: step + 1, total })}</p>
      <h2 ref={heading} tabIndex={-1}>
        {title}
      </h2>
      {hint ? <p>{hint}</p> : null}
    </header>
  );
}
