import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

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
}: {
  label: string;
  icon?: ReactNode;
  /** Only the icon is drawn; the label is still read aloud. */
  compact?: boolean;
  question: string;
  yes: string;
  no: string;
  onYes: () => void;
}) {
  const [step, setStep] = useState<"rest" | "asking" | "kept">("rest");
  if (step !== "asking")
    return (
      <Button
        type="button"
        variant="ghost"
        size={compact ? "icon" : "default"}
        aria-label={compact ? label : undefined}
        autoFocus={step === "kept"}
        onClick={() => setStep("asking")}
      >
        {icon}
        {compact ? null : label}
      </Button>
    );
  return (
    <div role="group" aria-label={label} className="flex basis-full flex-wrap items-center gap-2">
      <p className="basis-full text-sm">{question}</p>
      <Button
        type="button"
        variant="destructive"
        onClick={() => {
          setStep("rest");
          onYes();
        }}
      >
        {yes}
      </Button>
      <Button type="button" variant="outline" autoFocus onClick={() => setStep("kept")}>
        {no}
      </Button>
    </div>
  );
}
