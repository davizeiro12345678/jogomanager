import { PlayerPortrait } from "./PlayerPortrait";
import stadium from "@/assets/hero-stadium.jpg?format=webp&w=640&quality=62&as=url";
import { useMemo, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { Crest } from "@/components/game/Crest";
import { GuestCloudPrompt } from "@/components/GuestCloudPrompt";
import { safeClub } from "@/game/squad";
import type { MatchRuntime } from "@/game/live-match";
import type { Position } from "@/game/types";
import { fullMatchLog } from "@/game/match-landmarks";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSponsoredCard } from "@/features/ads/AdZones";
import { StatRow } from "@/features/match/MatchHud";
import { MatchMoment } from "@/features/match/MatchMoment";
import { momentOf } from "@/features/match/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { useT } from "@/i18n/context";
import { fixedDecimals } from "@/i18n/feature-messages";
import { matchReportMessages } from "@/i18n/match-report-messages";

/** A shape for each end of a shot, so it does not take colour to tell them apart. */
const SHOT_MARK = {
  goal: "h-3 w-3 rounded-full bg-primary ring-2 ring-white",
  saved: "h-3 w-3 rotate-45 bg-warning",
  off: "h-3 w-3 rounded-full border-2 border-white/75",
};
const SHOT_KINDS = ["goal", "saved", "off"] as const;

/** Relatório completo de fim de jogo: notas, melhor em campo, mapa de chutes e súmula. */
export function MatchReport({
  sim,
  homeId,
  awayId,
  mySide,
  advancing,
  error,
  mode = "career",
  onFinish,
}: {
  sim: MatchRuntime;
  homeId: string;
  awayId: string;
  mySide: "home" | "away";
  onFinish: () => void;
  advancing?: boolean;
  /** Why the result was not kept; the button then tries again. */
  error?: string | null;
  mode?: "career" | "quick";
}) {
  const { dir, lang, t } = useT();
  const codes = usePositionCodes();
  const messages = matchReportMessages(lang);
  const finishLabel = mode === "quick" ? t("match.back") : messages.backToClub;
  const titleRef = useRef<HTMLParagraphElement>(null);
  const ratings = useMemo(() => sim.playerRatings(), [sim]);
  const motm = useMemo(() => sim.manOfTheMatch(), [sim]);
  const home = safeClub(homeId);
  const away = safeClub(awayId);
  const playerClub = motm?.side === "away" ? away : home;
  const penalties = sim.shootout ?? [];
  const [ph, pa] = sim.possessionPct();
  const log = fullMatchLog(sim.landmarks ?? [], sim.events, sim.eventSeq ?? sim.events.length);
  const mine = ratings.filter((r) => r.side === mySide).sort((a, b) => b.rating - a.rating);

  return (
    <DialogPrimitive.Root open>
      <DialogPrimitive.Content
        aria-modal="true"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={(event) => event.preventDefault()}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className="absolute inset-0 z-30 flex items-center justify-center bg-background/85 p-3"
      >
        <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card">
          <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-6">
            <div className="jm-result">
              <img className="jm-result-bg" alt="" src={stadium} />
              <DialogPrimitive.Title asChild>
                <p ref={titleRef} tabIndex={-1} className="jm-result-label">
                  {messages.title}
                </p>
              </DialogPrimitive.Title>
              <div className="jm-final-score">
                <div>
                  <Crest club={home} size={56} detail="simple" />
                  <span>{home.short}</span>
                </div>
                <div>
                  <strong dir="ltr">
                    {sim.stats.home.goals} – {sim.stats.away.goals}
                  </strong>
                  {penalties.length > 0 && (
                    <small>
                      {messages.penalties}{" "}
                      <b dir="ltr">
                        {penalties.filter((k) => k.side === "home" && k.scored).length} –{" "}
                        {penalties.filter((k) => k.side === "away" && k.scored).length}
                      </b>
                    </small>
                  )}
                </div>
                <div>
                  <Crest club={away} size={56} detail="simple" />
                  <span>{away.short}</span>
                </div>
              </div>
            </div>
            {motm ? (
              <div className="jm-best-player">
                <span aria-hidden="true">
                  <PlayerPortrait
                    player={{ id: motm.pid, name: motm.name, number: motm.number }}
                    size={64}
                    primary={playerClub.primary}
                    secondary={playerClub.secondary}
                  />
                </span>
                <div>
                  <p className="jm-result-label">{messages.bestPlayer}</p>
                  <strong>{motm.name}</strong>
                  <p>
                    {playerClub.short} · {codes[motm.pos as Position] ?? motm.pos} · #{motm.number}
                  </p>
                </div>
                <strong>{fixedDecimals(motm.rating, 1, lang)}</strong>
              </div>
            ) : null}

            <Tabs defaultValue="resumo" dir={dir}>
              <TabsList aria-label={messages.title} className="mt-4 flex w-full">
                {(
                  [
                    ["resumo", messages.summary],
                    ["notas", messages.ratings],
                    ["chutes", messages.shots],
                    ["sumula", messages.matchLog],
                  ] as const
                ).map(([value, label]) => (
                  <TabsTrigger key={value} value={value} className="flex-1 px-2">
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="resumo" className="mt-4">
                <div className="space-y-2">
                  <StatRow label={messages.possession} h={ph} a={pa} suffix="%" />
                  <StatRow
                    label={messages.shots}
                    h={sim.stats.home.shots}
                    a={sim.stats.away.shots}
                  />
                  <StatRow
                    label={messages.onTarget}
                    h={sim.stats.home.onTarget}
                    a={sim.stats.away.onTarget}
                  />
                  <StatRow
                    label={messages.fouls}
                    h={sim.stats.home.fouls}
                    a={sim.stats.away.fouls}
                  />
                  <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {sim.scorers.map((s, i) => (
                      <li key={i}>
                        {s.minute}' {s.name} ({s.side === "home" ? home.short : away.short})
                      </li>
                    ))}
                    {sim.scorers.length === 0 ? <li>{messages.noGoals}</li> : null}
                  </ul>
                </div>
              </TabsContent>

              <TabsContent value="notas" className="mt-4">
                <ul className="divide-y divide-border/50">
                  {mine.map((r) => (
                    <li key={r.pid} className="flex items-center gap-3 py-2 text-sm">
                      <span className="w-6 text-end tabular-nums text-muted-foreground">
                        {r.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {(
                            [
                              [messages.goals, r.goals],
                              [messages.assists, r.assists],
                              [messages.passes, r.passes],
                              [messages.tackles, r.tackles],
                              [messages.saves, r.saves],
                            ] as const
                          )
                            .filter(([, count]) => count > 0)
                            .map(([name, count]) => `${name} ${count}`)
                            .join(" · ")}
                        </span>
                      </span>
                      <span
                        className={`w-12 rounded-sm px-1 py-1 text-center font-semibold tabular-nums ${
                          r.rating >= 7.5
                            ? "bg-primary/20 text-primary"
                            : r.rating >= 6
                              ? "bg-secondary"
                              : "bg-destructive/20 text-destructive"
                        }`}
                      >
                        {fixedDecimals(r.rating, 1, lang)}
                      </span>
                    </li>
                  ))}
                </ul>
              </TabsContent>

              <TabsContent value="chutes" className="mt-4">
                <div>
                  <div className="relative mx-auto aspect-[3/2] w-full overflow-hidden rounded-xl border border-border/60 bg-pitch">
                    <div className="absolute inset-x-3 inset-y-3 rounded-sm border border-white/20" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
                    {sim.shotMap.map((s, i) => (
                      <span
                        key={i}
                        title={`${s.minute}' ${s.name}`}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 ${SHOT_MARK[s.result]}`}
                        style={{ left: `${50 + s.x * 0.9}%`, top: `${50 + s.z * 1.2}%` }}
                      />
                    ))}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                    {SHOT_KINDS.map((kind) => (
                      <li key={kind} className="flex items-center gap-2">
                        <i aria-hidden="true" className={SHOT_MARK[kind]} />
                        {messages[`shot_${kind}`]}{" "}
                        <span className="tabular-nums">
                          {sim.shotMap.filter((s) => s.result === kind).length}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </TabsContent>

              <TabsContent value="sumula" className="mt-4">
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {log.map((e, i) => (
                    <li key={i}>
                      <MatchMoment event={momentOf(sim, e)} className="flex items-start gap-2" />
                    </li>
                  ))}
                </ul>
              </TabsContent>
            </Tabs>

            {mode === "career" && (
              <>
                <div className="mt-6">
                  <GuestCloudPrompt next="/club" compact />
                </div>
                <NativeSponsoredCard context="postmatch" compact className="mt-3" />
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-border/60 bg-card px-6 py-3">
            {error ? (
              <p role="alert" className="mb-2 text-sm text-danger">
                {error}
              </p>
            ) : null}
            <Button loading={advancing ?? false} onClick={onFinish} className="w-full">
              {advancing ? messages.advancing : finishLabel}
            </Button>
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Root>
  );
}
