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
import { useT } from "@/i18n/provider";
import cover from "@/assets/hero-stadium.jpg?format=jpg&w=1024&quality=58&as=url";
import sources from "@/assets/hero-stadium.jpg?format=webp&w=640;1024;1080;1600&quality=62&as=srcset";
import { Crest } from "./Crest";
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
type CoverProps = { club: Club; art: SceneArt; children: ReactNode; large?: boolean };
export function CareerCover({ club, art, children, large = false }: CoverProps) {
  const { lang } = useT();
  const labels = lang.startsWith("en")
    ? ["Play 3D scene", "Hide 3D scene", "Pause", "Resume"]
    : lang.startsWith("es")
      ? ["Abrir escena 3D", "Ocultar escena 3D", "Pausar", "Reanudar"]
      : ["Abrir cena 3D", "Ocultar cena 3D", "Pausar", "Retomar"];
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
              {labels[paused ? 3 : 2]}
            </button>
          )}
          <button type="button" aria-pressed={active} onClick={toggle}>
            {labels[active ? 1 : 0]}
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
  const art = routes[path];
  if (!art) return null;
  const injured =
    path === "/training" && Object.values(career.players).some((player) => player.injuryWeeks > 0);
  return (
    <CareerCover art={injured ? "medical" : art} club={club}>
      <div className="jm-compact">
        <Crest club={club} size={46} />
        <div>
          <small>
            {club.name} · {career.season}
          </small>
          <strong>{title}</strong>
        </div>
      </div>
    </CareerCover>
  );
}
