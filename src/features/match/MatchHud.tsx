import { memo, useEffect, useRef, useState } from "react";
import { MatchScoreLine } from "./MatchScoreLine";
import { bandMessages } from "@/features/sandbox/band-messages";
import { safeClub } from "@/game/squad";
import { useCommentary } from "@/hooks/useSavedText";
import { matchScreenMessages } from "@/i18n/match-screen-messages";
import { useT } from "@/i18n/context";
import { fixedDecimals } from "@/i18n/feature-messages";
import { MatchMoment } from "./MatchMoment";
import type { Snap } from "./types";

export function StatRow({
  label,
  h,
  a,
  suffix = "",
  digits = 0,
  mark,
}: {
  label: string;
  h: number;
  a: number;
  suffix?: string;
  digits?: number;
  /** Colour of the card counted here, drawn beside each number. */
  mark?: string;
}) {
  const { lang } = useT();
  // Nothing on either side yet is a level match, not one the visitors lead.
  const pct = h + a > 0 ? (h / (h + a)) * 100 : 50;
  const figure = (value: number) => (
    <span className="flex items-center gap-1 font-display tabular-nums text-white">
      {mark ? <i aria-hidden="true" className={`h-3 w-2 rounded-sm ${mark}`} /> : null}
      {fixedDecimals(value, digits, lang)}
      {suffix}
    </span>
  );
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs text-white/75">
        {figure(h)}
        <span className="text-center">{label}</span>
        {figure(a)}
      </div>
      {/* The bars slide or scale: animating a width lays the page out again. */}
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-white/45">
        <div
          className="h-full border-r-2 border-black/40 bg-primary transition-transform duration-[var(--motion-enter)]"
          style={{ transform: `translateX(${pct - 100}%)` }}
        />
      </div>
    </div>
  );
}

/**
 * Pressão da partida: mede quem está criando mais nos últimos lances (chutes,
 * chutes no gol, escanteios) com esquecimento gradual, para o HUD mostrar de
 * quem é o jogo agora — e não o acumulado dos 90 minutos.
 */
function useMomentum(snap: Snap) {
  const prev = useRef({ hs: 0, as: 0, ho: 0, ao: 0, hc: 0, ac: 0 });
  const value = useRef(0);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const p = prev.current;
    const gain =
      (snap.hShots - p.hs) * 1 +
      (snap.hOn - p.ho) * 1.6 +
      (snap.hCorners - p.hc) * 0.8 -
      ((snap.aShots - p.as) * 1 + (snap.aOn - p.ao) * 1.6 + (snap.aCorners - p.ac) * 0.8);
    prev.current = {
      hs: snap.hShots,
      as: snap.aShots,
      ho: snap.hOn,
      ao: snap.aOn,
      hc: snap.hCorners,
      ac: snap.aCorners,
    };
    // decai devagar e soma o lance novo; fica preso entre -1 e 1
    const next = Math.max(-1, Math.min(1, value.current * 0.94 + gain * 0.35));
    value.current = next;
    setShown((v) => (Math.abs(v - next) > 0.02 ? next : v));
  }, [snap.hShots, snap.aShots, snap.hOn, snap.aOn, snap.hCorners, snap.aCorners]);

  return shown;
}

/** Linha do tempo com os marcos da partida (gols e cartões). */
function Timeline({ minute, marks }: { minute: number; marks: Snap["landmarks"] }) {
  const tell = useCommentary();
  return (
    <div className="relative mx-4 mb-1 mt-1 h-1 rounded-full bg-white/12">
      <div
        className="h-full origin-left bg-white/45 transition-transform duration-[var(--motion-enter)]"
        style={{ transform: `scaleX(${Math.min(1, minute / 90)})` }}
      />
      <span className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
      {marks.map((e, i) => (
        <span
          key={`${e.minute}-${i}`}
          title={tell(e.text) ?? undefined}
          className="absolute -top-[3px] h-[7px] w-[7px] -translate-x-1/2 rounded-full ring-1 ring-black/60"
          style={{
            left: `${Math.min(100, (e.minute / 90) * 100)}%`,
            background: e.type === "red" ? "var(--danger)" : "var(--match-ink, white)",
          }}
        />
      ))}
    </div>
  );
}

export const Scoreboard = memo(function Scoreboard({
  homeId,
  awayId,
  snap,
  paused,
  cheered,
  freePlay = false,
  told = 0,
}: {
  homeId: string;
  awayId: string;
  snap: Snap;
  paused: boolean;
  /** The side whose goals have a special moment card. */
  cheered?: "home" | "away";
  /** The match counts for nothing outside free play, and says so. */
  freePlay?: boolean;
  /** The last goal of that side the card did tell. Without the card, this notice does. */
  told?: number;
}) {
  const home = safeClub(homeId);
  const away = safeClub(awayId);
  const [ph, pa] = snap.poss;
  const momentum = useMomentum(snap);
  // pequeno destaque quando o placar muda
  const [flash, setFlash] = useState<"home" | "away" | null>(null);
  const { lang } = useT();
  const words = matchScreenMessages(lang);
  const last = useRef({ home: snap.hg, away: snap.ag });
  useEffect(() => {
    const { home, away } = last.current;
    last.current = { home: snap.hg, away: snap.ag };
    // After a skip the goals arrive together, under the final whistle.
    if (snap.finished) return setFlash(null);
    if (snap.hg === home && snap.ag === away) return;
    setFlash(snap.hg > home ? "home" : "away");
    const t = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [snap.hg, snap.ag, snap.finished]);
  const announced =
    flash !== null && (flash !== cheered || told !== (flash === "home" ? snap.hg : snap.ag));

  const phase =
    snap.phase === "first" ||
    snap.phase === "half" ||
    snap.phase === "second" ||
    snap.phase === "shootout" ||
    snap.phase === "done"
      ? words[snap.phase]
      : words.extra;
  const dangerActive = !paused && (snap.danger > 0.62 || snap.counter || snap.shotPower > 0.58);
  const broadcastCue = announced
    ? words.goal
    : !paused && snap.shotPower > 0.65
      ? words.hardShot
      : !paused && snap.counter
        ? words.counter
        : !paused && snap.danger > 0.62
          ? words.pressure
          : null;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex flex-col items-center px-3">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {/* Said when something changes. The minute would be read out all match long. */}
        {`${home.name} ${snap.hg}, ${away.name} ${snap.ag}. ${paused ? words.paused : phase}.`}
      </p>
      <div
        className="match-scoreboard"
        data-goal={flash !== null || undefined}
        data-danger={dangerActive || undefined}
      >
        <div className="flex h-1 w-full">
          <div className="flex-1" style={{ background: home.primary }} />
          <div className="flex-1" style={{ background: away.primary }} />
        </div>
        <div className="match-score-meta">
          <span className="flex items-center gap-2">
            <i
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${paused ? "bg-warning" : "bg-danger"}`}
            />
            {paused ? words.paused : words.live}
            {freePlay ? <strong>{bandMessages(lang).badge}</strong> : null}
            {broadcastCue ? (
              <span className="rounded-sm bg-warning/15 px-2 text-xs uppercase tracking-wider text-warning">
                {broadcastCue}
              </span>
            ) : null}
          </span>
          <span>{phase}</span>
        </div>
        <MatchScoreLine
          home={home}
          away={away}
          homeGoals={snap.hg}
          awayGoals={snap.ag}
          clock={snap.clock}
        />
        <div className="h-1.5 w-full" style={{ background: away.primary }}>
          <div
            className="h-full origin-left transition-transform duration-[var(--motion-enter)]"
            style={{ transform: `scaleX(${ph / 100})`, background: home.primary }}
          />
        </div>
        {/* pressão: de quem é o jogo neste momento */}
        <div className="hidden px-3 pb-1 sm:block">
          <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
            <span className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
            <div
              className="absolute inset-y-0 left-1/2 w-1/2 origin-left transition-transform duration-[var(--motion-enter)]"
              style={{
                // Below zero it mirrors, and grows towards the away side.
                transform: `scaleX(${momentum})`,
                background: momentum >= 0 ? home.primary : away.primary,
              }}
            />
          </div>
        </div>

        <div className="hidden sm:block">
          <Timeline minute={snap.minute} marks={snap.landmarks} />
        </div>
      </div>

      {/* faixa de gol: aparece por poucos segundos quando o placar muda */}
      {announced ? (
        <p
          aria-live="polite"
          className="cs-anim-rise mt-3 rounded-xl bg-primary px-6 py-2 font-display text-2xl uppercase tracking-[0.4em] text-primary-foreground shadow-2xl shadow-primary/40 sm:text-3xl"
        >
          {words.goal}
        </p>
      ) : null}
    </div>
  );
});
export const Feed = memo(function Feed({ events }: { events: Snap["events"] }) {
  const { t } = useT();
  return (
    <div
      aria-label={t("match.events")}
      role="log"
      className="match-feed pointer-events-auto absolute bottom-24 left-3 z-10 hidden w-64 space-y-1 text-xs text-white/90 md:block [mask-image:linear-gradient(to_top,black_60%,transparent)]"
    >
      {events.slice(-4).map((event, i) => (
        <MatchMoment
          key={`${event.minute}-${i}-${event.type}`}
          event={event}
          className={`match-feed-moment ${event.type === "goal" ? "font-display text-sm text-primary" : ""}`}
        />
      ))}
    </div>
  );
});
