import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Compass, X } from "lucide-react";
import { useEffect, useState } from "react";
import { onboardingProgress, type OnboardingVisit } from "@/game/onboarding";
import type { CareerState } from "@/game/types";
import { buttonVariants } from "@/components/ui/button-variants";
import { Progress } from "@/components/ui/progress";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { firstStepsMessages } from "@/i18n/first-steps-messages";
import { useT } from "@/i18n/provider";
import { slotKey } from "@/lib/career-slot";
import { readOnboardingVisits } from "@/lib/onboarding-progress";
import { cn } from "@/lib/utils";

const dismissKey = (clubId: string) => slotKey(`onboard-done:${clubId}:1`);

/** Step-by-step guide from the chosen club to the first match. */
export function FirstMatchGuide({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = firstStepsMessages(lang);
  const [visits, setVisits] = useState<Set<OnboardingVisit>>(() => new Set());
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    // Storage is read after hydration so server and client markup match.
    setVisits(readOnboardingVisits(career.clubId));
    try {
      setDismissed(localStorage.getItem(dismissKey(career.clubId)) === "1");
    } catch {
      setDismissed(false);
    }
  }, [career.clubId]);

  const progress = onboardingProgress(career, visits);
  if (dismissed || progress.complete || career.season > 1) return null;
  const pct = Math.round((progress.doneCount / progress.steps.length) * 100);

  const dismiss = () => {
    try {
      localStorage.setItem(dismissKey(career.clubId), "1");
    } catch {
      // The current visit can still hide the guide.
    }
    setDismissed(true);
  };

  return (
    <section
      aria-labelledby="first-match-guide-title"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="mb-8 rounded-xl border border-border bg-card p-4 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="first-match-guide-title"
            className="flex items-center gap-2 font-display text-lg text-foreground"
          >
            <Compass size={20} aria-hidden="true" className="shrink-0 text-primary" />
            {words.title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {fillMessage(words.done, { n: progress.doneCount, total: progress.steps.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
          aria-label={words.hide}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <Progress value={pct} aria-label={words.progress} className="mt-3" />

      {progress.next ? (
        <div className="mt-4 flex flex-col gap-3 border-y border-border py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{words.next}</p>
            <p className="font-medium text-foreground">{words[`title_${progress.next.id}`]}</p>
            <p className="text-sm text-muted-foreground">
              {progress.next.id === "lineup"
                ? fillMessage(words.short, { n: progress.starters })
                : words[`hint_${progress.next.id}`]}
            </p>
          </div>
          <Link
            to={progress.next.to}
            className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}
          >
            {words[`go_${progress.next.id}`]} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {progress.steps.map((step, index) => (
          <li key={step.id}>
            <Link
              to={step.to}
              className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-background/40"
            >
              <span
                className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs ${
                  step.done
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground"
                }`}
                aria-hidden="true"
              >
                {step.done ? <Check size={16} /> : index + 1}
              </span>
              <span
                className={step.done ? "text-muted-foreground line-through" : "text-foreground"}
              >
                {words[`title_${step.id}`]}
              </span>
              <span className="sr-only">{step.done ? words.ready : words.pending}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
