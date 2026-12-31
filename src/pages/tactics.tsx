import { Link } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";

import { useAnnouncedUpdate } from "@/components/game/career-change";
import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer } from "@/components/game/screen-kit";
import { LineupPitch, type Shirt } from "@/components/game/squad/LineupPitch";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { pickLineup } from "@/game/career-lineup";
import { FORMATIONS } from "@/game/formations";
import { careerMatchEligibilityInput, getMatchEligibilityFailure } from "@/game/match-eligibility";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState, FormationKey, Player, Position, Tactics } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { deskMessages } from "@/i18n/desk-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { lineupBlockedMessages } from "@/i18n/lineup-blocked-messages";
import { useT } from "@/i18n/provider";
import { squadMessages } from "@/i18n/squad-messages";
import { placeName, tacticsMessages } from "@/i18n/tactics-messages";
import { useMarkOnboardingVisit } from "@/lib/onboarding-progress";
import { tacticsSyncMessage } from "./tactics-sync";
import "@/components/game/career-file.css";
import "@/components/game/squad/squad-page.css";

type Plan = Omit<Tactics, "formation">;

const FORMATION_KEYS: FormationKey[] = ["4-3-3", "4-4-2", "3-5-2", "4-2-3-1"];

const PRESETS = {
  possession: { mentality: 2, pressing: 1, width: 2, tempo: 0 },
  counter: { mentality: 1, pressing: 0, width: 1, tempo: 2 },
  press: { mentality: 3, pressing: 2, width: 1, tempo: 2 },
  allIn: { mentality: 4, pressing: 2, width: 2, tempo: 2 },
} as const satisfies Record<string, Plan>;
type Preset = keyof typeof PRESETS;
const PRESET_KEYS = Object.keys(PRESETS) as Preset[];
const PLAN_KEYS = ["mentality", "pressing", "width", "tempo"] as const;

const NEAR: Record<Position, Position[]> = {
  GK: [],
  DF: ["MF"],
  MF: ["DF", "FW"],
  FW: ["MF"],
};

/** Quão bem o jogador serve à posição do slot. */
function fit(player: Player, place: Position): Shirt["state"] {
  if (player.pos === place) return "ok";
  return NEAR[place].includes(player.pos) ? "warn" : "bad";
}

/** The best eleven of the squad for a formation, and its bench. */
const arranged = (career: CareerState, formation: FormationKey): CareerState => ({
  ...career,
  tactics: { ...career.tactics, formation },
  ...pickLineup(
    Object.values(career.players).filter((p) => p.clubId === career.clubId),
    formation,
    career,
  ),
});

/** The rule that keeps this line-up out of a match, if any. */
const blockedBy = (career: CareerState) =>
  getMatchEligibilityFailure(careerMatchEligibilityInput(career))?.code;

/** Who stands where, and how the team plays. Every change is kept at once. */
export function TacticsPage() {
  const { career: ready, settling, update: save, saving, sync, isLoading } = useCareer();
  const update = useAnnouncedUpdate(save);
  // Each change saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  const locked = !ready || saving;
  const { lang } = useT();
  const words = tacticsMessages(lang);
  const desk = deskMessages(lang);
  const locale = featureMessageLanguage(lang);
  const field = useRef<HTMLHeadingElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [swap, setSwap] = useState<{ from: number; to: number; ids: string[] } | null>(null);
  useMarkOnboardingVisit(career?.clubId, "tactics");

  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const plan = career.tactics;
  const blocked = blockedBy(career);
  const canSet = blocked !== undefined && !blockedBy(arranged(career, plan.formation));
  const slots = FORMATIONS[plan.formation];
  const lineup = career.lineup.map((id) => {
    const player = career.players[id];
    return player && playerForDisplay(player, career);
  });
  const change = (tactics: Partial<Tactics>) =>
    update({ ...career, tactics: { ...plan, ...tactics } });

  function setFormation(formation: FormationKey) {
    if (!career || locked) return;
    setPicked(null);
    update(arranged(career, formation));
  }

  /** Troca dois jogadores de posição dentro do onze inicial. */
  function swapPlaces(from: number, to: number) {
    // Still saving: the choice stays, so the second tap can be given again.
    if (!career || locked) return;
    setPicked(null);
    if (from === to) return;
    const next = [...career.lineup];
    [next[from], next[to]] = [next[to]!, next[from]!];
    if (update({ ...career, lineup: next })) setSwap({ from, to, ids: [next[to], next[from]] });
  }

  const preset = PRESET_KEYS.find((key) => PLAN_KEYS.every((k) => PRESETS[key][k] === plan[k]));
  const fits = lineup.map((player, i) =>
    player && slots[i] ? fit(player, slots[i].pos) : undefined,
  );
  const count = (state: Shirt["state"]) => fits.filter((value) => value === state).length;
  const choosing = picked === null ? undefined : lineup[picked];
  // Said only while it is true: a save that fails puts both back.
  const swapped =
    swap && career.lineup[swap.to] === swap.ids[0] && career.lineup[swap.from] === swap.ids[1]
      ? fillMessage(words.swapped, {
          a: career.players[swap.ids[0] ?? ""]?.name ?? "",
          b: career.players[swap.ids[1] ?? ""]?.name ?? "",
        })
      : "";
  const levels = { mentality: desk.mentalities, pressing: desk.pressings, width: desk.widths };
  const tuning = [
    ["mentality", desk.mentality, levels.mentality],
    ["pressing", desk.marking, levels.pressing],
    ["width", desk.width, levels.width],
    ["tempo", words.tempo, [words.tempo0, words.tempo1, words.tempo2]],
  ] as const;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            {plan.formation} · {preset ? words[preset] : words.custom} ·{" "}
            {desk.mentalities[plan.mentality]}
          </p>
          <p role="status">{tacticsSyncMessage(sync, saving, words)}</p>
        </header>

        {blocked ? (
          <Alert variant="warning" className="mb-4">
            <TriangleAlert aria-hidden="true" />
            <AlertContent>
              <p>{lineupBlockedMessages(lang)[blocked]}</p>
              {canSet ? null : <p className="text-muted-foreground">{words.noneLeft}</p>}
            </AlertContent>
            {canSet ? (
              <Button
                type="button"
                size="sm"
                aria-disabled={locked || undefined}
                onClick={() => {
                  if (locked) return;
                  setFormation(plan.formation);
                  // The notice leaves with its button: go on from the new line-up.
                  field.current?.focus({ preventScroll: true });
                }}
              >
                {words.setLineup}
              </Button>
            ) : (
              <Link to="/transfers" className={buttonVariants({ size: "sm" })}>
                {words.toMarket}
              </Link>
            )}
          </Alert>
        ) : null}

        <section className="squad-lineup" aria-labelledby="field-title">
          <div className="squad-lineup-pitch">
            <div className="squad-lineup-head">
              <h2 id="field-title" ref={field} tabIndex={-1}>
                {words.field}
              </h2>
              <p role="status">
                {choosing
                  ? fillMessage(words.second, { name: choosing.name })
                  : swapped || words.fieldHint}
              </p>
            </div>
            <LineupPitch
              formation={plan.formation}
              label={fillMessage(squadMessages(lang).pitch, { formation: plan.formation })}
              starters={lineup}
              pressed={picked}
              locked={locked}
              onPress={(index) => {
                if (picked === null) setPicked(index);
                else swapPlaces(picked, index);
              }}
              onDrop={swapPlaces}
              shirt={(_player, index) => {
                const state = fits[index] ?? "ok";
                const place = placeName(slots[index]?.label ?? "", locale);
                return {
                  state,
                  mark: place,
                  note:
                    state === "ok"
                      ? place
                      : `${place}, ${state === "warn" ? words.isAdapted : words.isWrong}`,
                };
              }}
            />
            <p className="mt-3 flex flex-wrap gap-1">
              <span className="file-tag">{fillMessage(words.natural, { n: count("ok") })}</span>
              <span className="file-tag tone-warn">
                {fillMessage(words.adapted, { n: count("warn") })}
              </span>
              <span className="file-tag tone-bad">
                {fillMessage(words.wrong, { n: count("bad") })}
              </span>
            </p>
            <Link to="/squad" className="file-card-link">
              {words.toSquad}
            </Link>
          </div>
          <div className="squad-options">
            <ChoiceGroup
              compact
              label={words.formation}
              options={FORMATION_KEYS.map((key) => ({ value: key, title: key }))}
              value={plan.formation}
              onChange={setFormation}
              locked={locked}
              repeatable={blocked !== undefined}
            />
            <ChoiceGroup
              label={words.style}
              options={PRESET_KEYS.map((key) => ({
                value: key,
                title: words[key],
                hint: words[`${key}Hint`],
              }))}
              value={preset}
              onChange={(key) => change(PRESETS[key])}
              locked={locked}
            />
          </div>
        </section>

        <section aria-labelledby="tuning-title">
          <div className="file-heading">
            <h2 id="tuning-title">{words.tuning}</h2>
          </div>
          <div className="file-stack file-pair">
            {tuning.map(([key, label, names]) => (
              <ChoiceGroup
                key={key}
                compact
                label={label}
                options={names.map((title, value) => ({ value, title }))}
                value={plan[key]}
                onChange={(value) => change({ [key]: value })}
                locked={locked}
              />
            ))}
          </div>
        </section>

        <div className="file-heading">
          <h2 id="strength-title">{words.strength}</h2>
        </div>
        <div className="file-ledger" role="group" aria-labelledby="strength-title">
          {(
            [
              ["GK", words.gk],
              ["DF", words.df],
              ["MF", words.mf],
              ["FW", words.fw],
            ] as const
          ).map(([pos, label]) => {
            const line = lineup.filter(
              (player, i): player is Player => !!player && slots[i]?.pos === pos,
            );
            const best = line.reduce<Player | undefined>(
              (top, player) => (top && top.ovr >= player.ovr ? top : player),
              undefined,
            );
            return (
              <LedgerEntry
                key={pos}
                label={label}
                value={
                  line.length ? Math.round(line.reduce((n, p) => n + p.ovr, 0) / line.length) : "—"
                }
                hint={
                  best ? fillMessage(words.best, { name: best.name, n: Math.round(best.ovr) }) : ""
                }
              />
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
