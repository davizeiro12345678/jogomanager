import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import { PlayerPortrait } from "@/components/game/PlayerPortrait";
import { useDialogLife } from "@/components/game/dialog-life";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toneClass, toneFor } from "@/components/ui/hud-tone";
import { Progress } from "@/components/ui/progress";
import { groupsFor, PERSONALITIES, PERSONALITY_DESC, profileFor } from "@/game/attributes";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage } from "@/game/economy";
import { formAdjustment, POSITION_WEIGHTS, positionalOverall } from "@/game/overall";
import { growthCeiling, DEVELOPMENT_OVR_WEIGHTS, effectivePlayer } from "@/game/player-development";
import type { CareerState, Player } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { AREAS, areaNames, attributeName } from "@/i18n/attribute-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { gameWord } from "@/i18n/game-words";
import { useT } from "@/i18n/provider";
import { type SheetMessages, sheetMessages } from "@/i18n/sheet-messages";

type Locale = "pt" | "en" | "es";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-0">
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 font-mono font-bold">{children}</span>
    </li>
  );
}

/** How much each area weighs in this position's level. */
function LevelParts({
  player,
  words,
  locale,
}: {
  player: Player;
  words: SheetMessages;
  locale: Locale;
}) {
  const baseline = player.developmentBase?.rulesVersion === 2 ? player.developmentBase : undefined;
  const weights = baseline ? DEVELOPMENT_OVR_WEIGHTS[player.pos] : POSITION_WEIGHTS[player.pos];
  const form = formAdjustment(player.form ?? 60);
  const names = areaNames(locale);
  const one = (n: number) =>
    n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <ul className="text-sm">
      {AREAS.map((area, i) => {
        if (!(weights[area] > 0)) return null;
        const points = player[area] - (baseline?.core[area] ?? 0);
        return (
          <Row
            key={area}
            label={
              <>
                {names[i]}
                <small className="block text-xs text-muted-foreground">
                  {fillMessage(words.part, {
                    points: one(points),
                    weight: Math.round(weights[area] * 100),
                  })}
                </small>
              </>
            }
          >
            {one(points * weights[area])}
          </Row>
        );
      })}
      <Row label={baseline ? words.start : words.base}>
        {baseline?.ovr ?? positionalOverall(player.pos, player)}
      </Row>
      {/* The newer rules leave form out of the level: listed here, the parts would not add up. */}
      {baseline ? null : (
        <Row label={words.form}>
          {form >= 0 ? "+" : ""}
          {form.toLocaleString(locale)}
        </Row>
      )}
      <Row label={words.now}>{one(player.ovr)}</Row>
    </ul>
  );
}

/** One player's file: how good, how he feels, what he is like, where he has been. */
export function PlayerSheet({
  player: chosen,
  career,
  onClose,
}: {
  player: Player;
  career?: CareerState;
  onClose: () => void;
}) {
  const { lang } = useT();
  const codes = usePositionCodes();
  const life = useDialogLife(onClose);
  const words = sheetMessages(lang);
  const locale = featureMessageLanguage(lang);
  const player = effectivePlayer(chosen, career);
  const profile = profileFor(player, career);
  const club = CLUBS[player.clubId];
  const character =
    words.character.split("|")[PERSONALITIES.indexOf(profile.personality)] ||
    PERSONALITY_DESC[profile.personality];
  const feelings = [
    [words.condition, player.condition],
    [words.morale, player.morale],
    [words.bond, profile.rapport],
  ] as const;

  return (
    <Dialog open={life.open} onOpenChange={life.onOpenChange}>
      <DialogContent
        className="max-w-3xl content-start"
        lang={locale}
        dir="ltr"
        onCloseAutoFocus={life.onCloseAutoFocus}
      >
        <DialogHeader className="flex-row items-center gap-4 space-y-0 pe-12 text-start">
          <PlayerPortrait
            player={player}
            size={84}
            {...(club ? { primary: club.primary, secondary: club.secondary } : {})}
          />
          <div className="min-w-0">
            <DialogTitle className="text-2xl">{player.name}</DialogTitle>
            <DialogDescription className="mt-1">
              {fillMessage(words.person, {
                n: player.number,
                pos: codes[player.pos],
                age: player.age,
                club: club?.name ?? words.noClub,
              })}
              <br />
              {fillMessage(words.body, {
                height: profile.height,
                weight: profile.weight,
                foot: gameWord(profile.foot, locale),
              })}
            </DialogDescription>
          </div>
        </DialogHeader>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-border py-3 text-sm sm:grid-cols-4">
          {[
            [words.level, Math.round(player.ovr)],
            [words.potential, Math.round(growthCeiling(player))],
            [words.wage, formatWage(player.wage, locale)],
            [words.value, formatMoney(player.value, 1, locale)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-mono text-lg font-bold">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-4 text-sm sm:grid-cols-3">
          {feelings.map(([label, value]) => (
            <div key={label}>
              <p className="mb-1 flex justify-between gap-2">
                {label} <span className="font-mono font-bold">{Math.round(value)}%</span>
              </p>
              <Progress value={value} tone={toneFor(value)} aria-label={label} />
            </div>
          ))}
        </div>

        <section className="text-sm">
          <h3 className="text-base font-semibold">
            {fillMessage(words.personality, { name: gameWord(profile.personality, locale) })}
          </h3>
          <p className="mt-1 text-muted-foreground">{character}</p>
          <p className="mt-1">{profile.traits.map((t) => gameWord(t, locale)).join(" · ")}</p>
        </section>

        <div className="grid gap-x-8 gap-y-4 md:grid-cols-2">
          {groupsFor(player.pos).map((group) => (
            <section key={group.label}>
              <h3 className="text-sm font-semibold">{gameWord(group.label, locale)}</h3>
              <ul className="mt-1 text-sm">
                {group.keys.map((key) => {
                  const value = Math.round(profile.attrs[key]);
                  return (
                    <Row key={key} label={attributeName(key, locale)}>
                      <span
                        className={`${toneClass[toneFor(value, { good: 74, warn: 50 })]} text-tone`}
                      >
                        {value}
                      </span>
                    </Row>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>

        <div className="file-folds">
          <details>
            <summary>
              <strong className="flex-1">{words.how}</strong>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <LevelParts player={player} words={words} locale={locale} />
          </details>
          <details>
            <summary>
              <strong className="flex-1">{words.clubs}</strong>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <ul className="file-rows">
              {profile.spells.map((spell, i) => (
                <li key={`${spell.clubId}-${i}`}>
                  <span className="min-w-0 flex-1">
                    <strong>{spell.clubName}</strong>
                    <small>
                      {spell.from}–{spell.to}
                    </small>
                  </span>
                  <span className="file-note">
                    {fillMessage(words.record, { apps: spell.apps, goals: spell.goals })}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </DialogContent>
    </Dialog>
  );
}
