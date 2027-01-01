import { Link } from "@tanstack/react-router";
import { ArrowRight, Flag, Hourglass, Target, TriangleAlert, Trophy } from "lucide-react";
import { useEffect, useState } from "react";

import { Progress } from "@/components/ui/progress";
import { hoursAway, type NextObjective, nextObjectives } from "@/game/next-objectives";
import type { CareerState } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { MILESTONE_ORDER, objectivesMessages } from "@/i18n/objectives-messages";
import { useT } from "@/i18n/provider";
import { slotKey } from "@/lib/career-slot";

const ICONS: Record<NextObjective["id"], typeof Target> = {
  pressure: TriangleAlert,
  board: Target,
  match: Flag,
  milestone: Trophy,
  season: Flag,
};

const visitKey = (career: CareerState) => slotKey(`jm.last-visit:${career.clubId}`);
/** Previous visit per club, read once per page load (effects may run twice in development). */
const previousVisit = new Map<string, number | null>();

/** Next clear goals for the season plus a welcome-back reminder after a break. */
export function NextObjectivesCard({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = objectivesMessages(lang);
  // The next match already leads the page; the goals here are the longer ones.
  const objectives = nextObjectives(career, 4)
    .filter((objective) => objective.id !== "match")
    .slice(0, 3);
  const [returning, setReturning] = useState(false);

  useEffect(() => {
    // Read storage after hydration so server and client markup match.
    try {
      if (!previousVisit.has(career.clubId)) {
        const raw = localStorage.getItem(visitKey(career));
        previousVisit.set(career.clubId, raw ? Number(raw) : null);
      }
      const last = previousVisit.get(career.clubId) ?? null;
      setReturning(hoursAway(last, Date.now()) !== null);
      localStorage.setItem(visitKey(career), String(Date.now()));
    } catch {
      setReturning(false);
    }
    // Only on entering the screen for this club, not on every save update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [career.clubId]);

  const goals = objectives.map((objective) => {
    const { text, values, milestone } = objective;
    const title =
      text === "milestone"
        ? words.milestones.split("|")[MILESTONE_ORDER.indexOf(milestone ?? "")]!
        : (text === "keep" || text === "reach" || text === "finish") && values["target"] === 1
          ? words[`${text}First`]
          : words[text];
    // Two of the landmarks count money, in millions.
    const money = milestone === "caixa" || milestone === "contratacao";
    return {
      ...objective,
      title: fillMessage(title, values),
      hint: fillMessage(
        words[`${text}Hint`],
        money ? { ...values, left: `€${values["left"]}M` } : values,
      ),
      go:
        text === "keep" || text === "reach" || text === "finish"
          ? words.tableGo
          : words[`${text}Go`],
    };
  });
  if (!goals.length) return null;
  return (
    <section
      aria-labelledby="next-objectives-title"
      className="file-goals"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
    >
      <h2 id="next-objectives-title">{words.title}</h2>
      {returning ? (
        <p role="status" className="file-return">
          <Hourglass size={16} className="mt-1 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {fillMessage(words.away, {
              round: career.round,
              season: career.season,
              goal: goals[0]!.title,
            })}
          </span>
        </p>
      ) : null}
      <ol>
        {goals.map(({ id, title, hint, go, progress, to }) => {
          const Icon = ICONS[id];
          return (
            <li key={id}>
              <p className="file-goal-title flex items-center gap-2">
                <Icon size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                {title}
              </p>
              <p className="text-muted-foreground">{hint}</p>
              {progress === null ? null : (
                <Progress
                  value={Math.round(progress * 100)}
                  aria-label={fillMessage(words.progress, { goal: title })}
                />
              )}
              <Link to={to} className="file-card-link justify-self-start">
                {go} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
