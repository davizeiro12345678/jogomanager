import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Circle, TriangleAlert } from "lucide-react";

import type { MatchReadiness as Readiness } from "@/game/career-desk";
import type { CareerState } from "@/game/types";
import type { DashboardMessages } from "@/i18n/dashboard-messages";
import { fillMessage } from "@/i18n/feature-messages";

function verdictText(readiness: Readiness, words: DashboardMessages) {
  const { verdict, out, tired, missing } = readiness;
  if (verdict === "ready") return words.ready;
  if (verdict === "short")
    return fillMessage(missing === 1 ? words.shortOne : words.shortMany, { n: missing });
  const players = verdict === "out" ? out : tired;
  const text =
    verdict === "out"
      ? players.length === 1
        ? words.outOne
        : words.outMany
      : players.length === 1
        ? words.tiredOne
        : words.tiredMany;
  return fillMessage(text, { n: players.length, names: players.map((p) => p.name).join(", ") });
}

function mentalityName(level: number, words: DashboardMessages) {
  const names = [
    words.mentality0,
    words.mentality1,
    words.mentality2,
    words.mentality3,
    words.mentality4,
  ];
  return names[level] ?? "";
}

type StepState = "done" | "todo" | "warn";
const STEP_ICON = { done: Check, todo: Circle, warn: TriangleAlert };

/** "Can I play now?" answered in one line, with the four things behind it. */
export function MatchReadiness({
  career,
  readiness,
  drillDone,
  unhappy,
  words,
}: {
  career: CareerState;
  readiness: Readiness;
  drillDone: boolean;
  unhappy: number;
  words: DashboardMessages;
}) {
  const ready = readiness.verdict === "ready";
  const steps: {
    to: "/squad" | "/tactics" | "/training";
    label: string;
    value: string;
    state: StepState;
  }[] = [
    {
      to: "/squad",
      label: words.lineup,
      value: fillMessage(words.lineupValue, { n: readiness.available }),
      state: ready ? "done" : "warn",
    },
    {
      to: "/tactics",
      label: words.plan,
      value: `${career.tactics.formation} · ${mentalityName(career.tactics.mentality, words)}`,
      state: "done",
    },
    {
      to: "/training",
      label: words.training,
      value: drillDone ? words.trainingDone : words.trainingOpen,
      state: drillDone ? "done" : "todo",
    },
    {
      to: "/squad",
      label: words.mood,
      value: unhappy
        ? fillMessage(unhappy === 1 ? words.unhappyOne : words.unhappyMany, { n: unhappy })
        : words.moodGood,
      state: unhappy ? "warn" : "done",
    },
  ];
  return (
    <section className="file-ready" aria-labelledby="match-ready-title">
      <div className="file-ready-verdict" data-ready={ready}>
        <h2 id="match-ready-title">{words.readyTitle}</h2>
        <p>{verdictText(readiness, words)}</p>
      </div>
      <ul className="file-ready-steps">
        {steps.map((step) => {
          const Icon = STEP_ICON[step.state];
          return (
            <li key={step.label}>
              <Link to={step.to} data-state={step.state}>
                <Icon size={18} aria-hidden="true" />
                <span>
                  <strong>{step.label}</strong>
                  <small>{step.value}</small>
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
