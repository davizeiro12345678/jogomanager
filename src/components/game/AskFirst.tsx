import { type ReactNode, useId, useRef, useState } from "react";

import { Button, type ButtonProps } from "@/components/ui/button";

/** Long enough for a double tap to end: its second tap is not an answer. */
const ANSWER_AFTER_MS = 500;

/**
 * A button for something that cannot be undone. The first press asks, in the
 * same place, and the safe answer has the focus.
 */
export function AskFirst({
  label,
  icon,
  compact = false,
  question,
  yes,
  no,
  onYes,
  disabled = false,
  variant = "ghost",
  yesVariant = "destructive",
  subject,
  detail,
}: {
  label: string;
  icon?: ReactNode;
  /** Only the icon is drawn; the label is still read aloud. */
  compact?: boolean;
  question: string;
  yes: string;
  no: string;
  onYes: () => void;
  disabled?: boolean;
  /** How the first button looks. */
  variant?: ButtonProps["variant"];
  /** Red by default. Signing or building has no way back either, but nothing is lost. */
  yesVariant?: ButtonProps["variant"];
  /** Read aloud after the label when the page has the same button for many things. */
  subject?: string | undefined;
  /** What happens after "yes", under the question. */
  detail?: ReactNode;
}) {
  const id = useId();
  const askedAt = useRef(0);
  const group = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<"rest" | "asking" | "kept">("rest");
  if (step !== "asking")
    return (
      <Button
        type="button"
        variant={variant}
        size={compact ? "icon" : "default"}
        aria-label={compact ? label : undefined}
        autoFocus={step === "kept"}
        // The answer is being saved: disabled for real, the button would lose the focus.
        disabled={disabled && step !== "kept"}
        aria-disabled={disabled || undefined}
        className="aria-disabled:opacity-50"
        onClick={() => {
          if (disabled) return;
          askedAt.current = performance.now();
          setStep("asking");
        }}
      >
        {icon}
        {compact ? null : label}
        {subject && !compact ? <span className="sr-only">: {subject}</span> : null}
      </Button>
    );
  const answer = (after?: () => void) => {
    if (performance.now() - askedAt.current < ANSWER_AFTER_MS) return;
    after?.();
    // The button takes the focus back, unless the page has sent it somewhere else.
    const stays = !after || group.current?.contains(document.activeElement);
    setStep(stays ? "kept" : "rest");
  };
  return (
    <div
      ref={group}
      role="group"
      aria-labelledby={`${id}-question`}
      aria-describedby={detail ? `${id}-detail` : undefined}
      className="flex basis-full flex-wrap items-center gap-2"
    >
      <p id={`${id}-question`} className="basis-full text-sm font-semibold">
        {question}
      </p>
      {detail ? (
        <p id={`${id}-detail`} className="basis-full text-sm text-muted-foreground">
          {detail}
        </p>
      ) : null}
      <Button type="button" variant={yesVariant} disabled={disabled} onClick={() => answer(onYes)}>
        {yes}
      </Button>
      <Button type="button" variant="outline" autoFocus onClick={() => answer()}>
        {no}
      </Button>
    </div>
  );
}
