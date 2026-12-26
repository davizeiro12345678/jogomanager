import { MENU_3D_FALLBACK_TIMEOUT_MS, NARRATIVE_AUTO_TIMEOUT_MS } from "@/game/cinematic-cover";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import type { SceneArt } from "@/content/cutscene-types";
import type { Club, CareerState } from "@/game/types";
import { prefersReducedMotion, watchReducedMotion } from "@/game/device";
import { featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { CLUBS } from "@/game/data/leagues";
import { nextFixture } from "@/game/season";
import { Clapperboard, EyeOff } from "lucide-react";
import cover from "@/assets/hero-stadium.jpg?format=jpg&w=1024&quality=58&as=url";
import sources from "@/assets/hero-stadium.jpg?format=webp&w=640;1024;1080;1600&quality=62&as=srcset";
import { Crest } from "./Crest";
import { FORMATIONS } from "@/game/formations";
import { Link } from "@tanstack/react-router";
import "./career-cover.css";

const Stage = lazy(() =>
  import("./CinematicStage3D").then((module) => ({ default: module.CinematicStage3D })),
);
const routes: Record<string, SceneArt> = {
  "/club": "arrival",
  "/squad": "dressing",
  "/tactics": "tactics",
  "/training": "training",
  "/finances": "board",
  "/board": "board",
  "/transfers": "transfer",
  "/scouting": "staff",
  "/news": "press",
  "/league": "arrival",
  "/cup": "tunnel",
  "/history": "press",
  "/stats": "staff",
  "/carreira": "office",
  "/replays": "pitchentry",
  "/loja": "kitroom",
  "/multiplayer": "tunnel",
};
const SCENE_LABELS = {
  pt: { play: "Abrir cena 3D", hide: "Ocultar cena 3D", pause: "Pausar", resume: "Retomar" },
  en: { play: "Play 3D scene", hide: "Hide 3D scene", pause: "Pause", resume: "Resume" },
  es: { play: "Abrir escena 3D", hide: "Ocultar escena 3D", pause: "Pausar", resume: "Reanudar" },
};
type CoverProps = { club: Club; art: SceneArt; children: ReactNode; large?: boolean };
export function CareerCover({ club, art, children, large = false }: CoverProps) {
  const { lang } = useT();
  const labels = featureMessages(lang, SCENE_LABELS);
  const host = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"static" | "auto" | "manual">("static");
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);
  const hide = useCallback(() => {
    setMode("static");
    setReady(false);
    setPaused(false);
  }, []);
  const show = useCallback(() => setReady(true), []);
  useEffect(() => {
    const onMotion = (reduce: boolean) => {
      setReduced(reduce);
      if (reduce) hide();
    };
    onMotion(prefersReducedMotion());
    let enabled = true;
    try {
      enabled = localStorage.getItem("manager3d.menuScenes") !== "off";
    } catch {
      /* private session */
    }
    if (large && enabled && !prefersReducedMotion()) setMode("auto");
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((entries) => setVisible(Boolean(entries[0]?.isIntersecting)))
        : null;
    if (host.current) observer?.observe(host.current);
    const unwatch = watchReducedMotion(onMotion);
    return () => {
      observer?.disconnect();
      unwatch();
    };
  }, [large, hide]);
  useEffect(() => {
    if (mode === "static" || ready) return;
    const id = window.setTimeout(
      hide,
      mode === "auto" ? MENU_3D_FALLBACK_TIMEOUT_MS : NARRATIVE_AUTO_TIMEOUT_MS,
    );
    return () => window.clearTimeout(id);
  }, [mode, ready, hide]);
  const active = mode !== "static" && !reduced;
  const toggle = () => {
    try {
      localStorage.setItem("manager3d.menuScenes", active ? "off" : "on");
    } catch {
      /* session only */
    }
    if (active) hide();
    else setMode("manual");
  };
  return (
    <div
      ref={host}
      data-stage={ready ? "live" : mode}
      data-scene={art}
      className={`jm-cover ${large ? "jm-cover-large" : ""}`}
      style={{ "--team-tone": club.primary } as CSSProperties}
    >
      <img
        alt=""
        src={cover}
        srcSet={sources}
        sizes="(max-width: 960px) 100vw, 75vw"
        className="jm-cover-image"
      />
      {active && (
        <div aria-hidden="true" inert className="jm-cover-camera">
          <Suspense fallback={null}>
            <Stage
              art={art}
              primary={club.primary}
              secondary={club.secondary}
              language={lang}
              qualityMode="media"
              mood={art === "trophy" ? "good" : "neutral"}
              size="geral"
              dollyFrom={0}
              dollyTo={0.24}
              paused={paused || !visible}
              onUnavailable={hide}
              onVisible={show}
              onReady={show}
            />
          </Suspense>
        </div>
      )}
      <div className="jm-cover-caption">{children}</div>
      {!reduced && (
        <div className="jm-cover-controls">
          {ready && active && (
            <button type="button" onClick={() => setPaused((p) => !p)}>
              {paused ? labels.resume : labels.pause}
            </button>
          )}
          <button
            type="button"
            className="jm-cover-scene"
            aria-pressed={active}
            aria-label={active ? labels.hide : labels.play}
            onClick={toggle}
          >
            {active ? (
              <EyeOff size={17} aria-hidden="true" />
            ) : (
              <Clapperboard size={17} aria-hidden="true" />
            )}
            <span>{active ? labels.hide : labels.play}</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function CareerMasthead({
  club,
  career,
  path,
  title,
}: {
  club: Club;
  career: CareerState;
  path: string;
  title: string;
}) {
  const { t } = useT();
  const art = routes[path];
  if (!art) return null;
  const injured =
    path === "/training" &&
    Object.values(career.players).some(
      (player) => player.clubId === career.clubId && player.injuryWeeks > 0,
    );
  const slots = FORMATIONS[career.tactics.formation];
  // The header already names the club. Spend this line on what comes next.
  const fixture = nextFixture(career);
  const home = fixture && CLUBS[fixture.home];
  const away = fixture && CLUBS[fixture.away];
  const teamView = path === "/training" || path === "/squad" || path === "/tactics";
  const destination = teamView ? (path === "/tactics" ? "/squad" : "/tactics") : "/dashboard";
  const linkLabel =
    destination === "/squad"
      ? t("nav.squad")
      : destination === "/tactics"
        ? t("nav.tactics")
        : t("nav.panel");
  return (
    <CareerCover art={injured ? "medical" : art} club={club}>
      <div className="jm-compact" aria-label={title} role="group">
        <span className="jm-compact-crests" aria-hidden="true">
          {home && away ? (
            <>
              <Crest club={home} size={44} />
              <Crest club={away} size={44} />
            </>
          ) : (
            <Crest club={club} size={46} />
          )}
        </span>
        <div>
          <small>
            {t("shell.season")} {career.season} · {t("shell.round")} {career.round}
          </small>
          {home && away ? (
            <strong>
              <span aria-hidden="true">
                {home.short} <i>×</i> {away.short}
              </span>
              <span className="sr-only">
                {home.name} × {away.name}
              </span>
            </strong>
          ) : (
            <strong>{club.name}</strong>
          )}
          <Link className="jm-cover-shortcut" to={destination}>
            {linkLabel}
            {teamView ? " · " + career.tactics.formation : ""}{" "}
            <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
              →
            </span>
          </Link>
        </div>
        {teamView && slots ? (
          <svg className="jm-board" viewBox="0 0 280 166" fill="none" aria-hidden="true">
            <rect width="280" height="166" rx="4" fill="var(--pitch)" />
            <g stroke="var(--pitch-line)" strokeWidth="1.4">
              <path d="M7 7h266v152H7z M140 7v152 M7 38h42v90H7 M273 38h-42v90h42 M7 62h17v42H7 M273 62h-17v42h17" />
              <circle cx="140" cy="83" r="24" />
            </g>
            {slots.map(({ x, z, label }, i) => {
              const p = career.players[career.lineup[i] ?? ""];
              return (
                <circle
                  key={label + i}
                  cx={140 + x * 124}
                  cy={83 + z * 73}
                  r="6.2"
                  stroke="var(--foreground)"
                  strokeWidth="2"
                  fill={p?.clubId === career.clubId ? club.primary : "var(--muted)"}
                />
              );
            })}
          </svg>
        ) : (
          <div className="jm-insignia" aria-hidden="true">
            <Crest club={club} size={172} detail="full" />
          </div>
        )}
      </div>
    </CareerCover>
  );
}
