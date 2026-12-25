import { useMemo, useState } from "react";
import {
  Clapperboard,
  Play,
  Shirt,
  Mic2,
  BusFront,
  Building2,
  DoorOpen,
  Trophy,
  Search,
  Activity,
  Dumbbell,
  HeartPulse,
} from "lucide-react";
import { CUTSCENES } from "@/content/cutscenes";
import { safeClub } from "@/game/squad";
import type { ManagerLook } from "@/game/types";
import type { QualityLevel } from "@/game/device";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { sceneGalleryMessages } from "@/i18n/scene-gallery-messages";
import { CutsceneStage as Cutscene } from "./CutsceneStage";
import { preloadCinematicStage, useCinematicPreload } from "./cinematic-loading";
import { useSceneScript } from "./scene-script";
import "./studio.css";

const look: ManagerLook = { skin: 2, hair: 2, hairColor: "#30231d", beard: 1, outfit: 1 };
const examples = [
  { art: "dressing", icon: Shirt },
  { art: "press", icon: Mic2 },
  { art: "arrival", icon: BusFront },
  { art: "board", icon: Building2 },
  { art: "tunnel", icon: DoorOpen },
  { art: "trophy", icon: Trophy },
  { art: "training", icon: Activity },
  { art: "gym", icon: Dumbbell },
  { art: "medical", icon: HeartPulse },
] as const;
/** Moments of the staging worth looking at, in seconds. */
const MOMENTS = [
  ["at0", 0],
  ["at1", 1.972],
  ["at8", 8],
  ["at13", 13],
  ["at17", 17],
] as const;
const searchable = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function CinematicStudio({ clubId = "fla" }: { clubId?: string }) {
  useCinematicPreload();
  const { lang } = useT();
  const words = sceneGalleryMessages(lang);
  const script = useSceneScript(lang);
  const [scene, setScene] = useState<string | null>(null);
  const [selected, setSelected] = useState("derby-eve-talk");
  const [query, setQuery] = useState("");
  const [tried, setTried] = useState(false);
  const [quality, setQuality] = useState<QualityLevel | "auto">("auto");
  const [previewTime, setPreviewTime] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [narration, setNarration] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [startPaused, setStartPaused] = useState(false);
  const club = safeClub(clubId);
  const scenes = useMemo(
    () =>
      Object.values(CUTSCENES).map((item) => ({
        ...item,
        title: script?.say(`#${item.id}`, item.title) ?? item.title,
      })),
    [script],
  );
  const filtered = useMemo(
    () => scenes.filter((item) => searchable(item.title).includes(searchable(query))),
    [scenes, query],
  );
  const selectedScene = scenes.find((item) => item.id === selected);
  const open = (id: string) => {
    setTried(false);
    setScene(id);
  };
  return (
    <section
      className="studio-card"
      aria-label={words.gallery}
      lang={featureMessageLanguage(lang)}
      dir="ltr"
    >
      <div className="cinema-intro">
        <div className="mr-auto">
          <p className="studio-kicker flex items-center gap-2">
            <Clapperboard size={16} />
            {words.kicker}
          </p>
          <h2 className="max-w-[18em] text-balance">{words.title}</h2>
          <p className="studio-hint">{words.intro}</p>
        </div>
        <span className="studio-height">{fillMessage(words.total, { n: scenes.length })}</span>
      </div>
      <div className="studio-toolbar cinema-toolbar">
        <label className="min-w-0 flex-1 basis-48 text-xs text-muted-foreground">
          <span className="flex items-center gap-2">
            <Search size={14} />
            {words.search}
          </span>
          <input
            type="search"
            className="studio-input"
            aria-label={words.search}
            placeholder={words.searchExample}
            value={query}
            onChange={(e) => {
              const value = e.target.value;
              setQuery(value);
              const first = scenes.find((item) =>
                searchable(item.title).includes(searchable(value)),
              );
              if (first) setSelected(first.id);
            }}
          />
        </label>
        <label className="min-w-0 flex-1 basis-60 text-xs text-muted-foreground">
          {words.scene}
          <select
            aria-label={words.scene}
            className="studio-select"
            value={selected}
            disabled={filtered.length === 0}
            onChange={(e) => setSelected(e.target.value)}
          >
            {filtered.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="studio-button studio-button-primary self-end"
          disabled={filtered.length === 0}
          onPointerEnter={() => void preloadCinematicStage().catch(() => undefined)}
          onFocus={() => void preloadCinematicStage().catch(() => undefined)}
          onClick={() => open(selected)}
        >
          <Play size={16} />
          {words.watch}
        </button>
      </div>
      <p className="studio-hint px-4 pt-3" role="status">
        {filtered.length === 0
          ? words.none
          : query
            ? filtered.length === 1
              ? words.foundOne
              : fillMessage(words.found, { n: filtered.length })
            : selectedScene &&
              fillMessage(words.lines, {
                title: selectedScene.title,
                n: selectedScene.lines.length,
              })}
      </p>
      <div className="cinema-library" role="group" aria-label={words.places}>
        {examples.map(({ art, icon: Icon }) => (
          <button
            type="button"
            key={art}
            className="cinema-card"
            onClick={() => {
              const example =
                art === "trophy"
                  ? CUTSCENES["trophy-lift"]
                  : art === "arrival"
                    ? CUTSCENES["bus-arrival"]
                    : scenes.find((item) => item.art === art);
              if (example) {
                setSelected(example.id);
                setQuery("");
                open(example.id);
              }
            }}
          >
            <Icon size={24} />
            <strong>{words[art]}</strong>
            <span>{words[`${art}Hint`]}</span>
          </button>
        ))}
      </div>
      <details className="cinema-config">
        <summary>{words.settings}</summary>
        <div className="studio-fields">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={autoPlay}
              onChange={(e) => setAutoPlay(e.target.checked)}
            />
            {words.autoPlay}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={narration}
              onChange={(e) => setNarration(e.target.checked)}
            />
            {words.narration}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={reduceMotion}
              onChange={(e) => setReduceMotion(e.target.checked)}
            />
            {words.reduceMotion}
          </label>
          <label>
            {words.quality}
            <select
              aria-label={words.qualityLabel}
              value={quality}
              onChange={(e) => setQuality(e.target.value as QualityLevel | "auto")}
              className="studio-select"
            >
              {(["auto", "alta", "media", "baixa"] as const).map((level) => (
                <option key={level} value={level}>
                  {words[level]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {words.moment}
            <select
              aria-label={words.moment}
              value={previewTime}
              onChange={(e) => setPreviewTime(Number(e.target.value))}
              className="studio-select"
            >
              {MOMENTS.map(([name, time]) => (
                <option key={name} value={time}>
                  {words[name]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={startPaused}
              onChange={(e) => setStartPaused(e.target.checked)}
            />
            {words.startPaused}
          </label>
        </div>
      </details>
      {tried && (
        <p role="status" className="studio-footer">
          {words.tried}
        </p>
      )}
      {scene && (
        <Cutscene
          scene={scene}
          look={look}
          cinematic
          accent={club.primary}
          accent2={club.secondary}
          club={club}
          managerName={words.coach}
          renderQuality={quality}
          previewTime={previewTime}
          startPaused={startPaused}
          autoPlay={autoPlay}
          narrate={narration}
          reduceMotion={reduceMotion}
          onEffect={() => setTried(true)}
          onDone={() => setScene(null)}
        />
      )}
    </section>
  );
}
