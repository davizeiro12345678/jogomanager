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
import { featureMessageLanguage, featureMessages } from "@/i18n/feature-messages";
import { nextGameStripMessages } from "@/i18n/next-game-strip-messages";
import { useT } from "@/i18n/provider";
import { CLUBS } from "@/game/data/leagues";
import { nextFixture } from "@/game/season";
import { Clapperboard, EyeOff } from "lucide-react";
import cover from "@/assets/hero-stadium.jpg?format=jpg&w=1024&quality=58&as=url";
import sources from "@/assets/hero-stadium.jpg?format=webp&w=640;1024;1080;1600&quality=62&as=srcset";
import { Crest } from "./Crest";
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
      className={`jm-cover ${large ? "jm-cover-large" : "jm-cover-strip"}`}
      style={{ "--team-tone": club.primary } as CSSProperties}
    >
      {/* The strip has no room for a photo; it only stands behind a scene that is loading. */}
      {large || active ? (
        <img
          alt=""
          src={cover}
          srcSet={sources}
          sizes="(max-width: 960px) 100vw, 75vw"
          className="jm-cover-image"
        />
      ) : null}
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

/**
 * One line above the title: the next match and the way to prepare it. The
 * header already says the club, the season and the round, and the menu already
 * leads to the panel, so none of them comes back here.
 */
export function CareerMasthead({
  club,
  career,
  path,
}: {
  club: Club;
  career: CareerState;
  path: string;
}) {
  const { lang } = useT();
  const words = nextGameStripMessages(lang);
  const art = routes[path];
  const fixture = career.sacked ? undefined : nextFixture(career);
  const home = fixture && CLUBS[fixture.home];
  const away = fixture && CLUBS[fixture.away];
  if (!art || !home || !away) return null;
  const injured =
    path === "/training" &&
    Object.values(career.players).some(
      (player) => player.clubId === career.clubId && player.injuryWeeks > 0,
    );
  return (
    <CareerCover art={injured ? "medical" : art} club={club}>
      <div
        className="jm-strip"
        role="group"
        aria-label={words.next}
        lang={featureMessageLanguage(lang)}
      >
        <span className="jm-strip-crests" aria-hidden="true">
          <Crest club={home} size={26} />
          <Crest club={away} size={26} />
        </span>
        <p>
          <strong>
            <span aria-hidden="true">
              {home.short} × {away.short}
            </span>
            <span className="sr-only">
              {home.name} × {away.name}
            </span>
          </strong>{" "}
          <span>{fixture.home === career.clubId ? words.home : words.away}</span>
        </p>
        <Link className="jm-cover-shortcut" to="/pre-jogo">
          {words.prepare}
        </Link>
      </div>
    </CareerCover>
  );
}
