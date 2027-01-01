import { useId } from "react";

import { CompetitionRules } from "@/components/game/CompetitionRules";
import { FixtureRow } from "@/components/game/FixtureRow";
import { GameShell } from "@/components/game/GameShell";
import { cupRun, tieScore } from "@/components/game/record/cup-run";
import { FoldedMore } from "@/components/game/record/FoldedMore";
import { DataTable, NoCareer, PrimaryLink, SectionCard } from "@/components/game/screen-kit";
import { type Tone, toneClass } from "@/components/ui/hud-tone";
import { countryRegulation } from "@/game/competition-regulations";
import { groupTable, inGroupStage } from "@/game/cup";
import { CLUBS, getLeague } from "@/game/data/leagues";
import type { CupGroup, CupState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { type CompetitionMessages, competitionMessages } from "@/i18n/competition-messages";
import { cupPathMessages } from "@/i18n/cup-path-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

/** Your own way through each cup, first the ones you are still in; the rest on demand. */
export function CupPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = competitionMessages(lang);
  const own = cupPathMessages(lang);
  const empty = useId();
  if (!career) return <NoCareer loading={isLoading} hint={words.start} />;
  const country = getLeague(career.leagueId).country;
  const confed = countryRegulation(country).confederation;
  const cups = (career.cups ?? [])
    .filter(
      (c) =>
        !c.competitionId ||
        c.entered ||
        c.competitionId === `national:${country}` ||
        c.competitionId === `continental:${confed}` ||
        c.competitionId.startsWith("world:") ||
        (confed === "CONCACAF" && c.id === "regional_path"),
    )
    .sort((a, b) => Number(isAlive(b)) - Number(isAlive(a)));
  const alive = cups.filter(isAlive);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.cups}</h1>
          <p>
            {alive.length
              ? fillMessage(own.alive, { list: alive.map((c) => c.name).join(", ") })
              : own.over}
          </p>
        </header>
        {cups.length ? (
          <div className="file-stack file-pair items-start">
            {cups.map((cup) => (
              <CupCard key={cup.competitionId ?? cup.id} cup={cup} clubId={career.clubId} />
            ))}
          </div>
        ) : (
          <section className="file-decision tone-neutral" aria-labelledby={empty}>
            <div>
              <h2 id={empty}>{words.noCups}</h2>
              <p>{words.noCupsHint}</p>
            </div>
            <div className="file-decision-actions">
              <PrimaryLink to="/pre-jogo">{own.prematch}</PrimaryLink>
            </div>
          </section>
        )}
        <div className="mt-8">
          <FoldedMore title={words.rules} hint={words.cupsHint}>
            <CompetitionRules career={career} bare />
          </FoldedMore>
        </div>
      </div>
    </GameShell>
  );
}

const isAlive = (cup: CupState) => cup.entered !== false && !cup.out && !cup.winner;

function stageName(cup: CupState, stage: number, words: CompetitionMessages) {
  // A cup with groups starts from a qualifying round, kept as stage -3 in the save.
  if (cup.groups?.length && stage < -1) return words.preliminar;
  // Clubs join along the way: the save says how many play each of the early stages.
  const size = stage < 0 ? cup.phases?.at(stage - 4)?.size : undefined;
  if (size) return fillMessage(words.stageOf, { n: size });
  return words.stages.split("|")[stage] ?? fillMessage(words.stageOf, { n: 2 ** (4 - stage) });
}

const playsNow = (cup: CupState, clubId: string) =>
  inGroupStage(cup) ||
  cup.ties.some((tie) => tie.round === cup.stage && [tie.home, tie.away].includes(clubId));

/** The stage a waiting club comes in at: each one takes, in order, as many as it still needs. */
function entryStage(cup: CupState, clubId: string): number {
  const phases = cup.phases ?? [];
  let before = cup.automaticEntrants?.indexOf(clubId) ?? 0;
  for (let stage = cup.stage + 1; stage < 4; stage++) {
    const joins = (phases.at(stage - 4)?.size ?? 0) - (phases.at(stage - 5)?.size ?? 0) / 2;
    if (before < joins) return stage;
    before -= joins;
  }
  return cup.stage + 1;
}

function statusOf(cup: CupState, clubId: string, words: CompetitionMessages): [Tone, string] {
  if (cup.entered === false) return ["neutral", words.noPlace];
  if (cup.winner)
    return cup.winner === clubId
      ? ["good", words.champion]
      : ["neutral", fillMessage(words.championIs, { club: CLUBS[cup.winner]?.name ?? "—" })];
  if (cup.out) return ["bad", words.knockedOut];
  // Drawn straight into the next stage: naming this one reads as being left out of it.
  if (cup.automaticEntrants?.includes(clubId) && !playsNow(cup, clubId))
    return [
      "good",
      fillMessage(words.straightTo, { stage: stageName(cup, entryStage(cup, clubId), words) }),
    ];
  const stage = inGroupStage(cup)
    ? fillMessage(words.groupRound, { n: (cup.groupRound ?? 0) + 1 })
    : stageName(cup, cup.stage, words);
  return ["good", fillMessage(words.nextStage, { stage })];
}

/** Your matches are open; every other match of the cup waits folded, latest stage first. */
function CupCard({ cup, clubId }: { cup: CupState; clubId: string }) {
  const { lang } = useT();
  const words = competitionMessages(lang);
  const own = cupPathMessages(lang);
  const [tone, status] = statusOf(cup, clubId, words);
  const stages = [...new Set(cup.ties.map((t) => t.round))].sort((a, b) => b - a);
  const groups = cup.groups ?? [];
  const mine = groups.find((g) => g.clubIds.includes(clubId));
  // Over, your group is one more list to consult.
  const open = mine && inGroupStage(cup) ? mine : undefined;
  const others = groups.filter((g) => g !== open);
  const run = cupRun(cup, clubId);
  const pensLine = (pens: [string, string] | null) =>
    pens && fillMessage(own.pens, { a: pens[0], b: pens[1] });

  return (
    <SectionCard title={cup.name}>
      <p>
        <span className={`file-tag ${toneClass[tone]}`}>{status}</span>
      </p>
      {run.length ? (
        <>
          <h3 className="mt-4">{own.run}</h3>
          <ul className="file-rows">
            {run.map((game, i) => (
              // They are all yours, so what stands out is the one still to come.
              <FixtureRow
                key={i}
                home={game.home}
                away={game.away}
                score={game.score}
                mine={game.score === null}
              >
                <small>
                  {[
                    typeof game.stage === "number"
                      ? stageName(cup, game.stage, words)
                      : fillMessage(own.groupMatch, {
                          name: game.stage.group,
                          n: game.stage.round,
                        }),
                    game.score === null ? own.toPlay : pensLine(game.pens),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </FixtureRow>
            ))}
          </ul>
        </>
      ) : null}
      {open ? <GroupTable group={open} clubId={clubId} /> : null}
      <div className="competition-folds">
        {stages.map((stage) => {
          const ties = cup.ties.filter((t) => t.round === stage);
          return (
            <details key={stage}>
              <summary>
                {fillMessage(own.games, { stage: stageName(cup, stage, words), n: ties.length })}
              </summary>
              <ul className="file-rows">
                {ties.map((t) => {
                  const { score, pens } = tieScore(t);
                  return (
                    <FixtureRow
                      key={`${t.home}-${t.away}`}
                      home={t.home}
                      away={t.away}
                      score={score}
                      mine={t.home === clubId || t.away === clubId}
                    >
                      {pens ? <small>{pensLine(pens)}</small> : null}
                    </FixtureRow>
                  );
                })}
              </ul>
            </details>
          );
        })}
        {others.length ? (
          <details>
            <summary>{open ? words.otherGroups : own.groups}</summary>
            {others.map((group) => (
              <GroupTable key={group.label} group={group} clubId={clubId} />
            ))}
          </details>
        ) : null}
        {cup.formatNote ? (
          <details>
            <summary>{own.format}</summary>
            <p>{words.formatNote || cup.formatNote}</p>
          </details>
        ) : null}
      </div>
    </SectionCard>
  );
}

function GroupTable({ group, clubId }: { group: CupGroup; clubId: string }) {
  const words = competitionMessages(useT().lang);
  const name = fillMessage(words.group, { name: group.label });
  return (
    <div className="standings mt-4">
      <h3>{name}</h3>
      <p className="file-note mb-2">{words.through}</p>
      <DataTable label={name} fit="pin">
        <thead>
          <tr>
            <th scope="col">{words.club}</th>
            {words.cols.split("|").map((col) => (
              <th key={col} scope="col">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groupTable(group).map((r, i) => (
            <tr key={r.clubId} data-mine={r.clubId === clubId || undefined}>
              <th scope="row" data-zone={i < 2 ? "acesso" : "none"}>
                {i + 1}. {CLUBS[r.clubId]?.name ?? r.clubId}
              </th>
              <td>{r.p}</td>
              <td>{r.gf - r.ga}</td>
              <td>
                <strong>{r.pts}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  );
}
