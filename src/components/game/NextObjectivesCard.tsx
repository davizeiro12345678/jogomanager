import { Link } from "@tanstack/react-router";
import { ArrowRight, Flag, Hourglass, Target, Trophy, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { CareerState } from "@/game/types";
import { Progress } from "@/components/ui/progress";
import { nextObjectives, returnReminder, type NextObjective } from "@/game/next-objectives";

const ICONS: Record<NextObjective["id"], typeof Target> = {
  pressure: TriangleAlert,
  board: Target,
  match: Flag,
  milestone: Trophy,
  season: Flag,
};

const visitKey = (career: CareerState) => `jm.last-visit:${career.clubId}`;
/** Previous visit per club, read once per page load (effects may run twice in development). */
const previousVisit = new Map<string, number | null>();

/** Next clear goals for the season plus a welcome-back reminder after a break. */
export function NextObjectivesCard({ career }: { career: CareerState }) {
  // The next match already leads the page; the goals here are the longer ones.
  const objectives = nextObjectives(career, 4)
    .filter((objective) => objective.id !== "match")
    .slice(0, 3);
  const [reminder, setReminder] = useState<string | null>(null);

  useEffect(() => {
    // Read storage after hydration so server and client markup match.
    try {
      if (!previousVisit.has(career.clubId)) {
        const raw = localStorage.getItem(visitKey(career));
        previousVisit.set(career.clubId, raw ? Number(raw) : null);
      }
      const last = previousVisit.get(career.clubId) ?? null;
      setReminder(returnReminder(last, career, Date.now())?.message ?? null);
      localStorage.setItem(visitKey(career), String(Date.now()));
    } catch {
      setReminder(null);
    }
    // Only on entering the screen for this club, not on every save update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [career.clubId]);

  if (objectives.length === 0) return null;
  return (
    <section aria-labelledby="next-objectives-title" className="file-goals">
      <h2 id="next-objectives-title">Próximos objetivos</h2>
      {reminder ? (
        <p role="status" className="file-return">
          <Hourglass size={16} className="mt-1 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {reminder} Seu próximo objetivo: <strong>{objectives[0]!.title}</strong>.
          </span>
        </p>
      ) : null}
      <ol>
        {objectives.map((objective) => {
          const Icon = ICONS[objective.id];
          return (
            <li key={objective.id}>
              <p className="file-goal-title flex items-center gap-2">
                <Icon size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                {objective.title}
              </p>
              <p className="text-muted-foreground">{objective.detail}</p>
              {objective.progress !== null ? (
                <Progress
                  value={Math.round(objective.progress * 100)}
                  aria-label={`Progresso: ${objective.title}`}
                />
              ) : null}
              <Link to={objective.to} className="file-card-link justify-self-start">
                {objective.cta} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
