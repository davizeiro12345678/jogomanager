import { PlayerPortrait } from "./PlayerPortrait";
import stadium from "@/assets/hero-stadium.jpg?format=webp&w=640&quality=62&as=url";
import { useMemo, useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";

import { Crest } from "@/components/game/Crest";
import { GuestCloudPrompt } from "@/components/GuestCloudPrompt";
import { safeClub } from "@/game/squad";
import type { MatchRuntime } from "@/game/live-match";
import { Button } from "@/components/ui/button";
import { NativeSponsoredCard } from "@/features/ads/AdZones";
import { useT } from "@/i18n/context";
import { matchReportMessages } from "@/i18n/match-report-messages";

/** Relatório completo de fim de jogo: notas, melhor em campo, mapa de chutes e súmula. */
export function MatchReport({
  sim,
  homeId,
  awayId,
  mySide,
  advancing,
  mode = "career",
  onFinish,
}: {
  sim: MatchRuntime;
  homeId: string;
  awayId: string;
  mySide: "home" | "away";
  onFinish: () => void;
  advancing?: boolean;
  mode?: "career" | "quick";
}) {
  const { dir, lang, t } = useT();
  const messages = matchReportMessages(lang);
  const finishLabel = mode === "quick" ? t("match.back") : messages.backToClub;
  const titleRef = useRef<HTMLParagraphElement>(null);
  const ratings = useMemo(() => sim.playerRatings(), [sim]);
  const motm = useMemo(() => sim.manOfTheMatch(), [sim]);
  const home = safeClub(homeId);
  const away = safeClub(awayId);
  const playerClub = motm?.side === "away" ? away : home;
  const penalties = sim.shootout ?? [];
  const penaltiesLabel = lang.startsWith("pt")
    ? "Pênaltis"
    : lang.startsWith("es")
      ? "Penaltis"
      : "Penalties";
  const [ph, pa] = sim.possessionPct();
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
        className="absolute inset-0 z-30 flex items-center justify-center bg-background/85 p-3 backdrop-blur"
      >
        <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border/60 bg-card">
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-5">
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
                      {penaltiesLabel}{" "}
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
                    {playerClub.short} · {motm.pos} · #{motm.number}
                  </p>
                </div>
                <strong>{motm.rating.toFixed(1)}</strong>
              </div>
            ) : null}

            <Tabs.Root defaultValue="resumo" dir={dir}>
              <Tabs.List
                aria-label={messages.title}
                className="mt-4 flex max-w-full gap-1 overflow-x-auto rounded-xl bg-secondary p-1 text-xs"
              >
                {(
                  [
                    ["resumo", messages.summary],
                    ["notas", messages.ratings],
                    ["chutes", messages.shots],
                    ["sumula", messages.matchLog],
                  ] as const
                ).map(([value, label]) => (
                  <Tabs.Trigger asChild key={value} value={value}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11 flex-1 rounded-lg px-2 py-1.5 font-display uppercase tracking-wide text-muted-foreground transition data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:hover:bg-primary data-[state=active]:hover:text-primary-foreground"
                    >
                      {label}
                    </Button>
                  </Tabs.Trigger>
                ))}
              </Tabs.List>

              <Tabs.Content value="resumo" className="mt-4">
                <div className="space-y-2">
                  <Bar label={messages.possession} h={ph} a={pa} suffix="%" />
                  <Bar label={messages.shots} h={sim.stats.home.shots} a={sim.stats.away.shots} />
                  <Bar
                    label={messages.onTarget}
                    h={sim.stats.home.onTarget}
                    a={sim.stats.away.onTarget}
                  />
                  <Bar label={messages.fouls} h={sim.stats.home.fouls} a={sim.stats.away.fouls} />
                  <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                    {sim.scorers.map((s, i) => (
                      <li key={i}>
                        {s.minute}' {s.name} ({s.side === "home" ? home.short : away.short})
                      </li>
                    ))}
                    {sim.scorers.length === 0 ? <li>{messages.noGoals}</li> : null}
                  </ul>
                </div>
              </Tabs.Content>

              <Tabs.Content value="notas" className="mt-4">
                <ul className="divide-y divide-border/50">
                  {mine.map((r) => (
                    <li key={r.pid} className="flex items-center gap-3 py-2 text-sm">
                      <span className="w-6 text-right font-display text-muted-foreground">
                        {r.number}
                      </span>
                      <span className="flex-1 truncate">{r.name}</span>
                      <span className="hidden w-40 gap-2 text-xs text-muted-foreground sm:flex">
                        <span>{r.goals}G</span>
                        <span>{r.assists}A</span>
                        <span>{r.passes}P</span>
                        <span>{r.tackles}D</span>
                        {r.pos === "GK" ? <span>{r.saves}S</span> : null}
                      </span>
                      <span
                        className={`w-11 rounded-md px-1 py-0.5 text-center font-display tabular-nums ${
                          r.rating >= 7.5
                            ? "bg-primary/20 text-primary"
                            : r.rating >= 6
                              ? "bg-secondary"
                              : "bg-destructive/20 text-destructive"
                        }`}
                      >
                        {r.rating.toFixed(1)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Tabs.Content>

              <Tabs.Content value="chutes" className="mt-4">
                <div>
                  <div className="relative mx-auto aspect-[3/2] w-full overflow-hidden rounded-xl border border-border/60 bg-[linear-gradient(180deg,#14472c,#0d3521)]">
                    <div className="absolute inset-x-3 inset-y-3 rounded border border-white/20" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-white/20" />
                    {sim.shotMap.map((s, i) => (
                      <span
                        key={i}
                        title={`${s.minute}' ${s.name}`}
                        className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                          s.result === "goal"
                            ? "bg-primary ring-2 ring-white"
                            : s.result === "saved"
                              ? "bg-amber-400"
                              : "bg-white/40"
                        }`}
                        style={{ left: `${50 + s.x * 0.9}%`, top: `${50 + s.z * 1.2}%` }}
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{messages.shotLegend}</p>
                </div>
              </Tabs.Content>

              <Tabs.Content value="sumula" className="mt-4">
                <ul className="space-y-1 text-sm text-muted-foreground">
                  {sim.events.map((e, i) => (
                    <li key={i}>{e.text}</li>
                  ))}
                </ul>
              </Tabs.Content>
            </Tabs.Root>

            {mode === "career" && (
              <div className="mt-5">
                <GuestCloudPrompt next="/club" compact />
              </div>
            )}

            <NativeSponsoredCard context="postmatch" compact className="mt-3" />
          </div>

          <div className="shrink-0 border-t border-border/60 bg-card px-5 py-3">
            <Button
              disabled={advancing}
              onClick={onFinish}
              className="w-full rounded-lg bg-primary px-4 py-2.5 font-display text-sm uppercase tracking-widest text-primary-foreground disabled:opacity-50 disabled:cursor-wait"
            >
              {advancing ? messages.advancing : finishLabel}
            </Button>
          </div>
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Root>
  );
}

function Bar({
  label,
  h,
  a,
  suffix = "",
}: {
  label: string;
  h: number;
  a: number;
  suffix?: string;
}) {
  const total = Math.max(1, h + a);
  return (
    <div>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span className="tabular-nums text-foreground">
          {h}
          {suffix}
        </span>
        <span>{label}</span>
        <span className="tabular-nums text-foreground">
          {a}
          {suffix}
        </span>
      </div>
      <div className="mt-1 flex h-2 overflow-hidden rounded-full bg-secondary">
        <div className="bg-primary" style={{ width: `${(h / total) * 100}%` }} />
        <div
          className="ml-auto bg-muted-foreground/50"
          style={{ width: `${(a / total) * 100}%` }}
        />
      </div>
    </div>
  );
}
