import { useState } from "react";
import { toast } from "sonner";

import { GameShell } from "@/components/game/GameShell";
import { MatchResult } from "@/components/game/MatchResult";
import { resultLetter } from "@/components/game/result-words";
import { EmptyState, NoCareer, PrimaryLink, SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { achievementById } from "@/game/achievements";
import type { AutoWeek } from "@/game/autoplay";
import { autoSeasonAsync } from "@/game/simWorkerClient";
import { useCareer } from "@/hooks/useCareer";
import { achievementsMessages } from "@/i18n/achievements-messages";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import "@/components/game/career-file.css";

export function AutoSeasonPage() {
  const { career: ready, settling, update, saving, isLoading } = useCareer();
  const { lang } = useT();
  const words = recordMessages(lang);
  const shared = careerScreenMessages(lang);
  const [weeks, setWeeks] = useState<AutoWeek[]>([]);
  const [running, setRunning] = useState<"week" | "end" | null>(null);
  const [last, setLast] = useState<"week" | "end" | null>(null);
  // Each round saves the career; the summary stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

  const run = async (what: "week" | "end") => {
    if (running || !ready || ready.sacked) return;
    setRunning(what);
    setLast(what);
    try {
      const result = await autoSeasonAsync(ready, what === "week" ? 1 : undefined);
      const played = result.weeks;
      const next = what === "week" ? played[0]?.state : result.state;
      // The summary only shows rounds that the save has accepted.
      if (!played.length || !next) return;
      if (!update(next)) toast.error(shared.stillSaving);
      else {
        setWeeks((shown) => [...[...played].reverse(), ...shown].slice(0, 60));
        const names = achievementsMessages(lang);
        const before = new Set(ready.achievements);
        for (const id of next.achievements ?? []) {
          const title = before.has(id)
            ? undefined
            : (names[`a_${id}` as keyof typeof names] ?? achievementById(id)?.title);
          if (title) toast.success(fillMessage(words.unlocked, { title }));
        }
      }
    } catch {
      toast.error(what === "week" ? words.weekFailed : words.endFailed);
    } finally {
      setRunning(null);
    }
  };

  const letters = weeks.filter((w) => w.kind === "match").map(resultLetter);
  const count = (letter: string) => letters.filter((l) => l === letter).length;
  const button = (what: "week" | "end") => ({
    type: "button" as const,
    // The pressed button waits without being disabled, so it keeps the focus.
    loading: running === what || (saving && last === what),
    disabled: (Boolean(running) || saving) && last !== what,
    onClick: () => void run(what),
    children: running === what ? words.running : what === "week" ? words.week : words.toEnd,
  });

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.auto}</h1>
          <p>{words.autoHint}</p>
        </header>
        {/* The sack may come in the middle of a run: the weeks played stay below it. */}
        {career.sacked ? (
          <EmptyState
            className="mb-6"
            title={shared.noClub}
            hint={shared.noClubHint}
            action={<PrimaryLink to="/board">{shared.seeOffers}</PrimaryLink>}
          />
        ) : (
          <div className="mb-6 flex flex-wrap gap-2">
            <Button {...button("week")} />
            <Button variant="outline" {...button("end")} />
          </div>
        )}
        <SectionCard
          title={words.summary}
          action={
            weeks.length ? (
              <Button type="button" variant="ghost" onClick={() => setWeeks([])}>
                {words.clear}
              </Button>
            ) : undefined
          }
          state={
            weeks.length
              ? undefined
              : { kind: "empty", title: words.noWeeks, hint: words.noWeeksHint }
          }
        >
          {letters.length ? (
            <p className="file-note" role="status">
              {fillMessage(words.tally, {
                p: letters.length,
                w: count("V"),
                d: count("E"),
                l: count("D"),
              })}
            </p>
          ) : null}
          <ul className="file-rows">
            {weeks.map((w, i) => (
              <li key={weeks.length - i} className="flex-wrap">
                {w.kind === "bye" ? (
                  fillMessage(words.bye, { n: w.round })
                ) : (
                  <MatchResult match={w} now={career.season} />
                )}
                {w.scorers.length ? (
                  <small className="w-full">
                    {fillMessage(words.scorers, {
                      list: w.scorers
                        .map((s) => (s.goals > 1 ? `${s.name} (${s.goals})` : s.name))
                        .join(", "),
                    })}
                  </small>
                ) : null}
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>
    </GameShell>
  );
}
