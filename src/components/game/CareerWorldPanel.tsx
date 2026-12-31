import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";

import { Cutscene } from "@/components/game/Cutscene";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { SavedText } from "@/components/game/SavedText";
import { ScreenTabs, SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { toneFor } from "@/components/ui/hud-tone";
import type { Cutscene as SceneData } from "@/content/cutscenes";
import {
  buildCareerInterview,
  INTERVIEW_LABELS,
  interviewContexts,
} from "@/game/career-interviews";
import {
  identityLabels,
  relationshipLabel,
  supporterAttendance,
  supporterClimate,
  worldFor,
} from "@/game/career-world";
import { castFor } from "@/game/cast";
import { applyChoiceEffect } from "@/game/choice-effects";
import { CLUBS } from "@/game/data/leagues";
import { DEFAULT_MANAGER_LOOK } from "@/game/manager-profile";
import type { CareerState } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { coachWeekMessages } from "@/i18n/coach-week-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { gameWord } from "@/i18n/game-words";
import { useT } from "@/i18n/provider";
import { worldMessages } from "@/i18n/world-messages";
import "@/components/game/career-file.css";

const SHOWN = 8;

/** How the coach is seen comes first; the press, the players and the memories follow. */
export function CareerWorldPanel({
  career,
  update,
}: {
  career: CareerState;
  update: (state: CareerState) => void;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const words = worldMessages(lang);
  const more = coachWeekMessages(lang);
  const locale = featureMessageLanguage(lang);
  const word = (value: string) => gameWord(value, locale);
  const [active, setActive] = useState<SceneData | null>(null);
  const [tab, setTab] = useState("image");
  const [all, setAll] = useState(false);
  const world = useMemo(() => worldFor(career), [career]);
  const labels = identityLabels(career);
  const climate = supporterClimate(career);
  const contexts = interviewContexts(career);
  const open = contexts.filter(({ available }) => available);
  const closed = contexts.filter(({ available }) => !available);
  const blocked =
    career.pressRound === career.round ||
    world.interviewedAt === `${career.clubId}:${career.season}:${career.round}`;
  const roster = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .sort((a, b) => b.ovr - a.ovr);
  const captain = roster[0];
  const cast = useMemo(
    () => castFor(career.clubId, career.season, career.managerName),
    [career.clubId, career.season, career.managerName],
  );
  const topics = words.topics.split("|");
  const reasons = words.reasons.split("|");
  const order = Object.keys(INTERVIEW_LABELS);
  const topicOf = (type: keyof typeof INTERVIEW_LABELS) =>
    topics[order.indexOf(type)] || INTERVIEW_LABELS[type];
  return (
    <div className="file-page" lang={locale} dir="ltr">
      <div className="file-stack">
        <ScreenTabs
          label={words.tabs}
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: "image", label: more.tabImage },
            { value: "press", label: words.tabPress },
            { value: "bonds", label: words.tabBonds },
            { value: "memories", label: words.tabMemories },
          ]}
        >
          {tab === "image" ? (
            <div className="file-stack">
              <SectionCard title={words.title}>
                <p className="file-note">{words.hint}</p>
                <dl className="file-facts coach-facts mt-4">
                  {[
                    [words.reputation, `${Math.round(world.identity.reputation)} / 100`],
                    [words.press, `${word(labels.imprensa)}, ${word(labels.trato)}`],
                    [words.group, word(labels.grupo)],
                    [words.style, word(labels.filosofia)],
                    [words.fansBond, word(relationshipLabel(career.fanApproval))],
                    [words.boardBond, word(relationshipLabel(career.approval))],
                    [words.youth, word(labels.base)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd className="font-semibold first-letter:uppercase">{value}</dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>

              <div>
                <p className="font-semibold">{words[climate]}</p>
                <p className="file-note mb-3">
                  <SavedText>{world.fans.lastReaction}</SavedText>
                </p>
                <div className="file-ledger">
                  <LedgerEntry
                    label={words.trust}
                    value={`${Math.round(world.fans.trust)}%`}
                    tone={toneFor(world.fans.trust)}
                    hint={words.trustHint}
                  />
                  <LedgerEntry
                    label={words.heat}
                    value={`${Math.round(world.fans.heat)}%`}
                    tone={toneFor(100 - world.fans.heat)}
                    hint={words.heatHint}
                  />
                  <LedgerEntry
                    label={words.crowd}
                    value={`${Math.round(supporterAttendance(career) * 100)}%`}
                    hint={words.crowdHint}
                  />
                </div>
              </div>
            </div>
          ) : tab === "press" ? (
            <SectionCard title={words.interview}>
              <p className="file-note">{blocked ? words.blocked : words.interviewHint}</p>
              {open.length ? (
                <ul className="file-rows mt-2">
                  {open.map(({ type, reason }) => (
                    <li key={type}>
                      <span className="min-w-0 flex-1">
                        <strong>{topicOf(type)}</strong>
                        <small>{reasons[order.indexOf(type)] || reason}</small>
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={blocked}
                        aria-label={`${words.interview}: ${topicOf(type)}`}
                        onClick={() => {
                          const scene = buildCareerInterview(career, type);
                          if (scene) setActive(scene);
                        }}
                      >
                        {words.interview}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="file-note mt-2">{more.noInterview}</p>
              )}
              {closed.length ? (
                <details className="file-more mt-4">
                  <summary>
                    <span className="min-w-0 flex-1">
                      <strong>{more.others}</strong>
                      <small>{fillMessage(more.othersHint, { n: closed.length })}</small>
                    </span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <ul className="file-rows">
                    {closed.map(({ type }) => (
                      <li key={type}>
                        <span className="min-w-0 flex-1">
                          <strong>{topicOf(type)}</strong>
                          <small>
                            {fillMessage(more[`when_${type}`], {
                              pressure: Math.round(career.pressure),
                              streak: career.streak,
                            })}
                          </small>
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </SectionCard>
          ) : tab === "bonds" ? (
            <SectionCard title={words.tabBonds}>
              <p className="file-note">{words.bondsHint}</p>
              <ul className="file-rows mt-2">
                {roster.slice(0, all ? undefined : SHOWN).map((player) => {
                  const bond = world.relationships[player.id]!;
                  return (
                    <li key={player.id} className="flex-wrap">
                      <span className="min-w-48 flex-1">
                        <strong>{player.name}</strong>
                        <small>
                          {fillMessage(words.person, {
                            pos: codes[player.pos],
                            age: player.age,
                            name: word(player.personality ?? "profissional"),
                          })}
                        </small>
                      </span>
                      <span>
                        <strong className="first-letter:uppercase">
                          {word(relationshipLabel(bond.trust))}
                        </strong>
                        <small>
                          {fillMessage(words.bond, {
                            trust: Math.round(bond.trust),
                            respect: Math.round(bond.respect),
                          })}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {all || roster.length <= SHOWN ? null : (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => setAll(true)}
                >
                  {fillMessage(words.showAll, { n: roster.length })}
                </Button>
              )}
            </SectionCard>
          ) : (
            <SectionCard
              title={words.memories}
              state={
                world.memories.length
                  ? undefined
                  : { kind: "empty", title: words.noMemories, hint: words.noMemoriesHint }
              }
            >
              <ol className="file-rows">
                {world.memories.map((memory) => (
                  <li key={memory.id}>
                    <span className="min-w-0 flex-1">
                      <small>
                        {fillMessage(words.when, {
                          s: memory.season,
                          n: memory.round,
                          club: CLUBS[memory.clubId]?.name ?? memory.clubId,
                        })}
                        {memory.weight >= 80 ? ` · ${words.strong}` : ""}
                      </small>
                      <strong>
                        <SavedText>{memory.title}</SavedText>
                      </strong>
                      <span className="block">
                        <SavedText>{memory.detail}</SavedText>
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </SectionCard>
          )}
        </ScreenTabs>
      </div>
      {active ? (
        <Cutscene
          scene={active.id}
          sceneData={active}
          look={career.manager?.look ?? DEFAULT_MANAGER_LOOK}
          club={CLUBS[career.clubId]}
          managerName={career.managerName}
          captainName={captain?.name}
          cast={cast}
          cinematic
          manner={world.identity}
          choiceContext={
            captain
              ? {
                  participants: {
                    captain: {
                      playerId: captain.id,
                      relationship: world.relationships[captain.id],
                      personality: captain.personality,
                    },
                  },
                }
              : undefined
          }
          onEffect={(effect, reaction) => update(applyChoiceEffect(career, effect, reaction))}
          onDone={() => setActive(null)}
        />
      ) : null}
    </div>
  );
}
