import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Progress } from "@/components/ui/progress";
import { ACHIEVEMENTS, careerMilestones } from "@/game/achievements";
import { formatMoney } from "@/game/economy";
import { useCareer } from "@/hooks/useCareer";
import { achievementsMessages, type AchievementsText } from "@/i18n/achievements-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { syncAchievements } from "@/lib/achievements.functions";
import "@/components/game/career-file.css";

const TIERS = ["bronze", "prata", "ouro"] as const;
const NONE: string[] = [];

export function ConquistasPage() {
  const { lang } = useT();
  const text = achievementsMessages(lang);
  const locale = featureMessageLanguage(lang);
  const { career: ready, settling, signedIn, isLoading } = useCareer();
  // Another screen's save may still be landing; the page stays in place.
  const career = ready ?? settling;
  const sync = useServerFn(syncAchievements);
  const synced = useRef<string | null>(null);
  const unlockedIds = career?.achievements ?? NONE;
  const unlocked = useMemo(() => new Set(unlockedIds), [unlockedIds]);

  useEffect(() => {
    if (!signedIn || career?.sandbox || unlockedIds.length === 0) return;
    const key = unlockedIds.slice().sort().join(",");
    if (synced.current === key) return;
    synced.current = key;
    // The page already shows what the career holds; the account copy can wait.
    sync().catch(() => {
      synced.current = null;
    });
  }, [signedIn, career?.sandbox, unlockedIds, sync]);

  if (!career) return <NoCareer loading={isLoading} />;

  const say = (key: string) => text[key as keyof AchievementsText];
  const of = (n: number | string, total: number | string) => fillMessage(text.of, { n, total });
  const total = ACHIEVEMENTS.length;
  const log = career.matchLog ?? [];
  const wins = log.filter((m) => m.gf > m.ga).length;
  const draws = log.filter((m) => m.gf === m.ga).length;
  const points = log.length ? (wins + draws * 0.34) / log.length : 0;
  const clubs = new Set((career.managerHistory ?? []).map(({ clubId }) => clubId)).size;
  const summary = fillMessage(text.summary, { n: unlockedIds.length, total });

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{text.title}</h1>
          <p className="mb-4">{summary}</p>
          <Progress
            value={unlockedIds.length}
            max={total}
            aria-label={text.title}
            valueText={summary}
          />
        </header>
        <SectionCard title={text.tiers}>
          <ul className="grid grid-cols-3 gap-4">
            {TIERS.map((tier) => {
              const items = ACHIEVEMENTS.filter((a) => a.tier === tier);
              return (
                <li key={tier}>
                  <span className="block text-sm text-muted-foreground">
                    {text[`tier_${tier}`]}
                  </span>
                  <span className="font-mono text-lg font-bold">
                    {of(items.filter(({ id }) => unlocked.has(id)).length, items.length)}
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>

        <section aria-labelledby="awards-coach">
          <div className="file-heading">
            <h2 id="awards-coach">{text.coach}</h2>
          </div>
          <div className="file-ledger">
            <LedgerEntry label={text.clubs} value={clubs} />
            <LedgerEntry label={text.seasons} value={career.history.length} />
            <LedgerEntry label={text.titles} value={career.trophies.length} />
            <LedgerEntry
              label={text.points}
              value={points.toLocaleString(locale, { style: "percent" })}
            />
          </div>
        </section>

        <SectionCard title={text.goals} className="mb-4">
          <p className="mb-4 text-sm text-muted-foreground">{text.goalsHint}</p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {careerMilestones(career).map(({ id, value, target, suffix }) => {
              const show = (n: number) =>
                suffix ? formatMoney(n, 0, locale) : n.toLocaleString(locale);
              const progress = of(show(value), show(target));
              return (
                <li key={id}>
                  <p className="mb-2 flex justify-between gap-3 text-sm">
                    <span>{say(`m_${id}`)}</span>
                    <span className="font-mono">{progress}</span>
                  </p>
                  <Progress
                    value={value}
                    max={target}
                    aria-label={say(`m_${id}`)}
                    valueText={progress}
                  />
                </li>
              );
            })}
          </ul>
        </SectionCard>

        <SectionCard title={text.all}>
          <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
            {ACHIEVEMENTS.map(({ id, icon, tier }) => {
              const date = career.achievementsUnlockedAt?.[id];
              const has = unlocked.has(id);
              return (
                <li key={id} className="flex items-start gap-3 border-t border-border py-4">
                  <span
                    aria-hidden="true"
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-xl"
                  >
                    {has ? icon : <Lock size={16} className="text-muted-foreground" />}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-sans text-base font-semibold">{say(`a_${id}`)}</h3>
                    <p className="text-sm text-muted-foreground">{say(`a_${id}_how`)}</p>
                    <p className={has ? "mt-1 text-sm text-success" : "mt-1 text-sm"}>
                      {text[`tier_${tier}`]}
                      {" · "}
                      {!has
                        ? text.locked
                        : date
                          ? fillMessage(text.unlockedOn, {
                              date: new Date(date).toLocaleDateString(locale, {
                                dateStyle: "medium",
                              }),
                            })
                          : text.unlocked}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>
    </GameShell>
  );
}
