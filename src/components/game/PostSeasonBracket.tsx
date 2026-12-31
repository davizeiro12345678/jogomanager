import { useState } from "react";

import { FixtureRow } from "@/components/game/FixtureRow";
import { StatePanel } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { formatFor, livePostSeason } from "@/game/competition-format";
import { bracketView } from "@/game/competition-postseason";
import { CLUBS } from "@/game/data/leagues";
import type { CareerState } from "@/game/types";
import { competitionMessages } from "@/i18n/competition-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

/** One stage at a time, with the club's own tie first. */
export function PostSeasonBracket({ career }: { career: CareerState }) {
  const words = competitionMessages(useT().lang);
  const view = bracketView(career);
  const live = livePostSeason(career);
  const [chosen, setChosen] = useState<string | null>(null);
  const format = formatFor(career.leagueId);
  const lastRound = Math.max(0, ...career.fixtures.filter((f) => !f.stage).map((f) => f.round));
  if (!format || !view)
    return (
      <StatePanel
        state={{
          kind: "empty",
          title: fillMessage(words.bracketWait, { n: lastRound }),
          hint: words.bracketWaitHint,
        }}
      />
    );

  const stages = format.steps.flat().filter((id) => view.ties.some((t) => t.stage === id));
  const stage = chosen && stages.includes(chosen) ? chosen : (live?.stage ?? stages.at(-1)!);
  const knockout = words.stages.split("|");
  const name = (id: string) => {
    if (id === "d-po") return words.accessPlayoff;
    const step = format.steps.findIndex((ids) => ids.includes(id));
    return knockout[step - 2] ?? fillMessage(words.stageOf, { n: 64 / 2 ** step });
  };
  const mine = (t: { home: string; away: string }) =>
    t.home === career.clubId || t.away === career.clubId;
  const ties = view.ties
    .filter((t) => t.stage === stage)
    .sort((a, b) => Number(mine(b)) - Number(mine(a)));

  return (
    <>
      {live ? null : (
        <p className="file-note mb-4">
          {fillMessage(words.bracketLast, { n: view.season, r: lastRound })}
        </p>
      )}
      <Field label={words.stage}>
        <NativeSelect value={stage} onChange={(e) => setChosen(e.target.value)}>
          {stages.map((id) => (
            <option key={id} value={id}>
              {name(id)}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <ul className="file-rows mt-4">
        {ties.map((t) => {
          const winner = t.winner && (CLUBS[t.winner]?.name ?? "—");
          return (
            <FixtureRow
              key={t.id}
              home={t.home}
              away={t.away}
              score={
                t.first && t.second
                  ? `${t.first.hg + t.second.ag}–${t.first.ag + t.second.hg}`
                  : null
              }
              mine={mine(t)}
            >
              {t.first ? (
                <small>
                  {fillMessage(t.second ? words.legs : words.firstLeg, {
                    a: t.first.hg,
                    b: t.first.ag,
                    c: t.second?.ag ?? "",
                    d: t.second?.hg ?? "",
                  })}
                  {t.penalties ? ` ${words.tiePens}` : null}
                  {winner
                    ? ` ${
                        stage === "d-f"
                          ? fillMessage(words.championIs, { club: winner })
                          : fillMessage(stage === "d-po" ? words.wentUp : words.wentThrough, {
                              club: winner,
                            })
                      }`
                    : null}
                </small>
              ) : null}
            </FixtureRow>
          );
        })}
      </ul>
    </>
  );
}
