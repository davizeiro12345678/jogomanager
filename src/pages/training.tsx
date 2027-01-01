import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { LeagueField } from "@/components/game/creation-parts";
import { GameShell } from "@/components/game/GameShell";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { DevelopmentServicesCard } from "@/components/game/services/DevelopmentServicesCard";
import { TrainingBoostCard } from "@/components/game/TrainingBoostCard";
import { drillTip, type DrillTip } from "@/components/game/training-tip";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { HudBar } from "@/components/ui/hud";
import { toneFor } from "@/components/ui/hud-tone";
import { NativeSelect } from "@/components/ui/native-select";
import { CLUBS, getLeague, LEAGUES } from "@/game/data/leagues";
import { growthCeiling, playerForDisplay } from "@/game/player-development";
import {
  DRILLS,
  drillFatigue,
  drillDoneThisRound,
  getDrill,
  playFriendly,
  runDrill,
} from "@/game/training-drills";
import type { CareerState, Player, TrainingFocus } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { usePaidCareerChanges } from "@/hooks/usePaidCareerChanges";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { attributeName } from "@/i18n/attribute-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { tacticsMessages } from "@/i18n/tactics-messages";
import { drillWords, trainingMessages } from "@/i18n/training-messages";
import "@/components/game/career-file.css";

const FOCUS: TrainingFocus[] = ["equilibrado", "ataque", "defesa", "fisico", "tecnica"];
const INTENSITY = [0, 1, 2] as const;

interface PartProps {
  career: CareerState;
  update: (next: CareerState) => boolean;
  /** A save is on its way, and another change would be refused. */
  locked: boolean;
}

/** One drill for the round comes first; the standing routine follows. */
export function TrainingPage() {
  const { career: ready, settling, update, saving, status, isLoading } = useCareer();
  const paid = usePaidCareerChanges({ career: ready, saving, status, update });
  const { locked } = paid;
  // Each choice saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  const { lang } = useT();
  const words = trainingMessages(lang);
  const codes = usePositionCodes();
  const locale = featureMessageLanguage(lang);
  if (!career) return <NoCareer loading={isLoading} />;
  // Everything here trains, plays or pays for a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const done = getDrill(drillDoneThisRound(career) ?? "");
  const players = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .map((p) => playerForDisplay(p, career));
  const average = (read: (p: Player) => number) =>
    players.reduce((sum, p) => sum + read(p), 0) / Math.max(1, players.length);
  const condition = average((p) => p.condition);
  const morale = average((p) => p.morale);
  const youngsters = players
    .filter((p) => p.age <= 23)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 6);
  const part = { career, update, locked };
  const tip = drillTip(career, condition);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>{done ? fillMessage(words.done, drillWords(done, locale)) : words.open}</p>
        </header>
        <div className="file-stack">
          <DrillOfTheRound {...part} tip={tip} condition={condition} />

          <SectionCard title={words.routine}>
            <p className="file-note mb-4">{words.routineHint}</p>
            <div className="file-facts mb-4">
              <HudBar
                label={words.condition}
                value={condition}
                tone={toneFor(condition, { good: 82, warn: 65 })}
              />
              <HudBar label={words.morale} value={morale} tone={toneFor(morale)} />
            </div>
            <ChoiceGroup
              label={words.focus}
              options={FOCUS.map((key) => ({
                value: key,
                title: words[key],
                hint: words[`${key}Hint`],
              }))}
              value={career.training}
              onChange={(training) => update({ ...career, training })}
              locked={locked}
            />
            <ChoiceGroup
              label={words.intensity}
              options={INTENSITY.map((level) => ({
                value: level,
                title: words[`level${level}`],
                hint: words[`level${level}Hint`],
              }))}
              value={career.trainingIntensity ?? 1}
              onChange={(trainingIntensity) => update({ ...career, trainingIntensity })}
              locked={locked}
            />
          </SectionCard>

          <div className="file-stack file-pair">
            <Friendly {...part} />
            <SectionCard title={words.young}>
              {youngsters.length ? (
                <ul className="file-rows">
                  {youngsters.map((p) => (
                    <li key={p.id}>
                      <span className="min-w-0 flex-1">
                        <strong>{p.name}</strong>
                        <small>
                          {fillMessage(words.person, { pos: codes[p.pos], age: p.age })}
                        </small>
                      </span>
                      <span className="file-note">
                        {fillMessage(words.ceiling, {
                          n: Math.round(growthCeiling(p)),
                        })}
                      </span>
                      <strong className="hud-num">{Math.round(p.ovr)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="file-note">{words.noYoung}</p>
              )}
            </SectionCard>
          </div>
        </div>

        {career.sandbox ? null : (
          <section aria-labelledby="coins-title">
            <div className="file-heading">
              <h2 id="coins-title">{words.coins}</h2>
            </div>
            <div className="file-stack file-pair">
              <DevelopmentServicesCard career={career} paid={paid} mode="training" />
              <TrainingBoostCard career={career} paid={paid} />
            </div>
          </section>
        )}
      </div>
    </GameShell>
  );
}

/** Opening a drill explains it; only the button inside spends the round. */
function DrillOfTheRound({
  career,
  update,
  locked,
  tip,
  condition,
}: PartProps & { tip: DrillTip | null; condition: number }) {
  const { lang } = useT();
  const words = trainingMessages(lang);
  const sectors = tacticsMessages(lang);
  const locale = featureMessageLanguage(lang);
  const done = Boolean(drillDoneThisRound(career));
  const report = career.trainingReports?.[0];
  const result = useRef<HTMLHeadingElement>(null);
  const [trained, setTrained] = useState(false);
  // The pressed button leaves with the list, so the answer takes the focus.
  useEffect(() => {
    if (trained && done) result.current?.focus({ preventScroll: true });
  }, [trained, done]);

  const train = (id: string) => {
    if (update(runDrill(career, id))) setTrained(true);
  };
  const first = tip && drillWords(tip.drill, locale);

  return (
    <SectionCard title={words.drill}>
      {tip && first ? (
        <div className="file-decision tone-good">
          <div>
            <h3>{fillMessage(words.tip, first)}</h3>
            <p>
              {tip.why === "tired"
                ? fillMessage(words.tipTired, { n: Math.round(condition) })
                : fillMessage(words.tipWeak, {
                    sector: sectors[tip.sector.toLowerCase() as Lowercase<typeof tip.sector>],
                    n: tip.level,
                  })}{" "}
              {first.about}
            </p>
          </div>
          <div className="file-decision-actions">
            <Button type="button" disabled={locked} onClick={() => train(tip.drill.id)}>
              {words.apply}
              <span className="sr-only">: {first.name}</span>
            </Button>
          </div>
        </div>
      ) : null}
      {done ? null : (
        <>
          <p className="file-note mb-3">{words.drillHint}</p>
          <div className="file-folds">
            {DRILLS.map((drill) => {
              const { name, about } = drillWords(drill, locale);
              return (
                <details key={drill.id} name="drill">
                  <summary>
                    <span className="min-w-0 flex-1">
                      <strong>{name}</strong>
                      <small>
                        {fillMessage(words.wear, {
                          n: Math.round(drillFatigue(drill, career.trainingIntensity)),
                          who: drill.targets
                            .map((pos) => sectors[pos.toLowerCase() as Lowercase<typeof pos>])
                            .join(", "),
                        })}
                      </small>
                    </span>
                    {tip?.drill === drill ? (
                      <span className="file-tag tone-good">{words.tipTag}</span>
                    ) : null}
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <p>{about}</p>
                  <p className="file-note">
                    {fillMessage(words.works, {
                      list: drill.attrKeys
                        .slice(0, 3)
                        .map((key) => attributeName(key, locale).toLowerCase())
                        .join(", "),
                    })}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-3"
                    disabled={locked}
                    onClick={() => train(drill.id)}
                  >
                    {words.apply}
                  </Button>
                </details>
              );
            })}
          </div>
        </>
      )}
      {report ? (
        <>
          <h3 ref={result} tabIndex={-1} className={done ? "mb-3" : "mb-3 mt-6"}>
            {words.last}
          </h3>
          <dl className="file-facts">
            <div>
              <dt>{words.load}</dt>
              <dd>{fillMessage(words.points, { n: report.load })}</dd>
            </div>
            <div>
              <dt>{words.after}</dt>
              <dd>{report.recovery}%</dd>
            </div>
            <div>
              <dt>{words.best}</dt>
              <dd>{report.responders.slice(0, 3).join(", ") || words.nobody}</dd>
            </div>
          </dl>
        </>
      ) : null}
    </SectionCard>
  );
}

function Friendly({ career, update, locked }: PartProps) {
  const { lang } = useT();
  const words = trainingMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [league, setLeague] = useState(career.leagueId);
  const [rival, setRival] = useState("");
  const score = (f: { hg: number; ag: number }) => `${f.hg}–${f.ag}`;
  const all = career.friendlies ?? [];
  const now = all.find((f) => f.season === career.season && f.round === career.round);
  const before = all.filter((f) => f !== now).slice(0, 4);
  const result = useRef<HTMLParagraphElement>(null);
  const [played, setPlayed] = useState(false);
  // The form leaves with the pressed button, so the score takes the focus.
  useEffect(() => {
    if (played && now) result.current?.focus({ preventScroll: true });
  }, [played, now]);

  return (
    <SectionCard title={words.friendly}>
      {now ? (
        <p ref={result} tabIndex={-1}>
          {fillMessage(words.score, {
            score: score(now),
            club: CLUBS[now.opponentId]?.name ?? now.opponentId,
          })}
        </p>
      ) : (
        <div className="file-stack">
          <p className="file-note">{words.friendlyHint}</p>
          <LeagueField
            label={words.league}
            // A copy: catalogue leagues join LEAGUES while the page is open.
            leagues={[...LEAGUES]}
            value={league}
            onValueChange={(id) => {
              setLeague(id);
              setRival("");
            }}
          />
          <Field label={words.rival}>
            <NativeSelect value={rival} onChange={(e) => setRival(e.target.value)}>
              <option value="">{words.pick}</option>
              {getLeague(league).clubs.map((club) =>
                club.id === career.clubId ? null : (
                  <option key={club.id} value={club.id}>
                    {club.name}
                  </option>
                ),
              )}
            </NativeSelect>
          </Field>
          <Button
            type="button"
            variant="outline"
            disabled={!rival || locked}
            onClick={() => {
              const match = playFriendly(career, rival);
              if (match && update(match.state)) setPlayed(true);
            }}
          >
            {words.play}
          </Button>
        </div>
      )}
      {before.length ? (
        <ul className="file-rows mt-3">
          {before.map((f) => (
            <li key={`${f.season}-${f.round}`}>
              <span className="min-w-0 flex-1">
                {CLUBS[f.opponentId]?.name ?? f.opponentId}
                <small>{fillMessage(words.before, { round: f.round, season: f.season })}</small>
              </span>
              <strong className="hud-num">{score(f)}</strong>
            </li>
          ))}
        </ul>
      ) : null}
    </SectionCard>
  );
}
