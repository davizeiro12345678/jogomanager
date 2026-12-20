import {
  Camera,
  ChevronDown,
  Clapperboard,
  Gauge,
  MonitorPlay,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import {
  lazy,
  type KeyboardEvent as ReactKeyboardEvent,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { useT } from "@/i18n/provider";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import {
  CAMERA_CATEGORIES,
  cameraOption,
  camerasForCategory,
  type CameraCategory,
  type CameraMode,
} from "@/game/camera-modes";
import type { SimView } from "@/game/sim-contracts";
import {
  setBroadcastPreferences,
  setVisual,
  toggleBroadcastFavorite,
  useVisual,
  type QualityPref,
} from "@/game/visual-settings";

const BroadcastCameraControls = lazy(() =>
  import("@/features/match/BroadcastCameraControls").then((module) => ({
    default: module.BroadcastCameraControls,
  })),
);

export type DeviceQuality = "baixa" | "media" | "alta";
export type BroadcastCockpitContext = "match" | "replay";

interface BroadcastCockpitProps {
  camera: CameraMode;
  deviceQuality: DeviceQuality;
  onCameraChange: (camera: CameraMode) => void;
  onQualityPreferenceChange?: (quality: QualityPref) => void;
  context?: BroadcastCockpitContext;
  sim?: SimView;
  className?: string;
}

import { graphicsPresetPatch } from "@/game/graphics-presets";
import { isCoarsePointer } from "@/game/device";
const QUALITY_OPTIONS: ReadonlyArray<{ id: QualityPref; label: string; description: string }> = [
  { id: "auto", label: "Auto", description: "Ajusta a cena para manter a partida estável." },
  { id: "baixa", label: "Baixa", description: "Prioriza fluidez em aparelhos modestos." },
  { id: "media", label: "Média", description: "Equilíbrio para telas e GPU intermediárias." },
  { id: "alta", label: "Alta", description: "Mais materiais, sombras e detalhes visíveis." },
  { id: "cinema", label: "Cinema", description: "Pós e detalhes editoriais para hardware capaz." },
];

function qualityLabel(preference: QualityPref, deviceQuality: DeviceQuality) {
  if (preference === "auto") return `Auto · ${deviceQuality}`;
  return preference === "cinema" ? "Cinema" : preference;
}

/**
 * Controle compartilhado de transmissão. Em telas pequenas se comporta como
 * uma bottom sheet; em desktop fica como painel secundário junto do HUD.
 */
export function BroadcastCockpit({
  camera,
  deviceQuality,
  onCameraChange,
  onQualityPreferenceChange,
  context = "match",
  sim,
  className = "",
}: BroadcastCockpitProps) {
  const { lang } = useT();
  const copy = careerScreenMessages(lang);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<CameraCategory>(() => cameraOption(camera).category);
  const panelId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const visual = useVisual();
  const [hasCustomFraming, setHasCustomFraming] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import("@/game/camera-interaction").then((mod) => {
      if (!active) return;
      const sync = () => {
        setHasCustomFraming(!mod.isCameraInteractionUntouched(mod.getCameraInteraction()));
      };
      sync();
      unsubscribe = mod.subscribeCameraInteraction(sync);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  const broadcast = visual.broadcast;
  const activeOption = cameraOption(camera);
  const isReplay = context === "replay";
  const currentReplayCamera =
    broadcast.replayCamera === "inherit" ? broadcast.camera : broadcast.replayCamera;

  // The director and match shortcuts can change the active lens outside this
  // popover. Keep its selected tab aligned so reopening the cockpit always
  // describes the camera that is actually on screen.
  useEffect(() => {
    setCategory(cameraOption(camera).category);
  }, [camera]);

  function focusCategory(index: number) {
    const nextIndex = (index + CAMERA_CATEGORIES.length) % CAMERA_CATEGORIES.length;
    const next = CAMERA_CATEGORIES[nextIndex];
    if (!next) return;
    setCategory(next.id);
    window.requestAnimationFrame(() =>
      document.getElementById(panelId + "-" + next.id + "-tab")?.focus(),
    );
  }

  function handleCategoryKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>, index: number) {
    switch (event.key) {
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        focusCategory(index - 1);
        break;
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        focusCategory(index + 1);
        break;
      case "Home":
        event.preventDefault();
        focusCategory(0);
        break;
      case "End":
        event.preventDefault();
        focusCategory(CAMERA_CATEGORIES.length - 1);
        break;
    }
  }

  function selectCamera(next: CameraMode) {
    setCategory(cameraOption(next).category);
    if (isReplay) {
      setBroadcastPreferences({ replayCamera: next, directorAuto: next === "director" });
    } else {
      setBroadcastPreferences({ camera: next, directorAuto: next === "director" });
    }
    onCameraChange(next);
  }

  function toggleDirector() {
    const enabled = !broadcast.directorAuto;
    const fallback = camera === "director" ? "broadcast" : camera;
    const next = enabled ? "director" : fallback;
    if (isReplay) {
      setBroadcastPreferences({ directorAuto: enabled, replayCamera: next });
    } else {
      setBroadcastPreferences({ directorAuto: enabled, camera: next });
    }
    setCategory(cameraOption(next).category);
    onCameraChange(next);
  }

  function setQualityPreference(next: QualityPref) {
    setVisual({ quality: next, frameTarget: "auto" });
    onQualityPreferenceChange?.(next);
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <div className={`relative ${className}`}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            type="button"
            aria-label={`Abrir cabine de transmissão; câmera atual: ${activeOption.label}`}
            aria-expanded={open}
            aria-controls={panelId}
            className={`flex min-h-11 items-center gap-2 rounded-full border px-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-popover ${
              open
                ? "border-primary/70 bg-primary/20 text-foreground"
                : "border-foreground/10 bg-foreground/5 text-foreground/85 hover:bg-foreground/15"
            }`}
          >
            {broadcast.directorAuto ? (
              <Clapperboard size={15} className="text-primary" />
            ) : (
              <Camera size={15} />
            )}
            <span className="font-display text-[11px] uppercase tracking-wide">
              {activeOption.shortLabel}
            </span>
            {hasCustomFraming ? (
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            ) : null}
            <ChevronDown
              size={14}
              className={
                open
                  ? "rotate-180 transition-transform motion-reduce:transition-none"
                  : "transition-transform motion-reduce:transition-none"
              }
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            closeButtonRef.current?.focus();
          }}
          id={panelId}
          aria-labelledby={panelId + "-title"}
          aria-describedby={panelId + "-description"}
          className="z-[70] w-[min(23rem,calc(100vw-1.5rem))] max-h-[calc(100dvh-12rem)] overflow-y-auto rounded-xl border border-white/15 bg-popover/95 p-3 text-popover-foreground shadow-2xl backdrop-blur-xl"
        >
          <div
            className="mx-auto mb-2 h-1 w-10 rounded-full bg-foreground/25 md:hidden"
            aria-hidden="true"
          />
          <header className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
              <MonitorPlay size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                id={panelId + "-title"}
                className="font-display text-sm uppercase tracking-[0.15em] text-foreground"
              >
                Cabine de transmissão
              </h2>
              <p id={panelId + "-description"} className="mt-0.5 text-xs text-foreground/60">
                {isReplay
                  ? `Replay usa ${cameraOption(currentReplayCamera).label.toLowerCase()} por padrão.`
                  : "Escolha a leitura do jogo sem perder o lance."}
              </p>
            </div>
            <Button
              variant="ghost"
              ref={closeButtonRef}
              type="button"
              onClick={() => setOpen(false)}
              className="grid h-11 w-11 place-items-center rounded-full text-foreground/60 transition-colors motion-reduce:transition-none hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Fechar cabine de transmissão"
            >
              <X size={17} />
            </Button>
          </header>

          <div className="mt-3 rounded-md border border-primary/20 bg-primary/[.08] p-2.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 font-display text-[11px] uppercase tracking-[0.18em] text-primary">
                  <Clapperboard size={12} /> Diretor automático
                </p>
                <p className="mt-1 text-xs text-foreground/65">
                  {broadcast.directorAuto
                    ? "Planos cinematográficos com retenção de cena ativa."
                    : "A lente atual fica fixa até você trocar."}
                </p>
              </div>
              <Button
                variant="ghost"
                type="button"
                role="switch"
                aria-label="Diretor automático"
                aria-checked={broadcast.directorAuto}
                onClick={toggleDirector}
                className={`relative h-11 w-14 shrink-0 rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  broadcast.directorAuto ? "bg-primary" : "bg-foreground/15"
                }`}
              >
                <span
                  className={`absolute left-1.5 top-1.5 h-8 w-8 rounded-full bg-foreground shadow transition-transform motion-reduce:transition-none ${
                    broadcast.directorAuto ? "translate-x-[1.125rem]" : "translate-x-0"
                  }`}
                />
              </Button>
            </div>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-[11px] uppercase tracking-[0.2em] text-foreground/50">
                Câmeras
              </p>
              <span className="text-[11px] text-foreground/45">
                {isReplay
                  ? "Preferência do replay"
                  : "Favoritos ficam disponíveis em qualquer partida"}
              </span>
            </div>
            <div
              className="mt-2 grid grid-cols-4 gap-1"
              role="tablist"
              aria-label="Categorias de câmera"
              aria-orientation="horizontal"
            >
              {CAMERA_CATEGORIES.map((item, index) => {
                const selected = category === item.id;
                const tabId = panelId + "-" + item.id + "-tab";
                const tabPanelId = panelId + "-" + item.id + "-panel";
                return (
                  <Button
                    variant="ghost"
                    key={item.id}
                    id={tabId}
                    type="button"
                    role="tab"
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    aria-controls={tabPanelId}
                    onClick={() => setCategory(item.id)}
                    onKeyDown={(event) => handleCategoryKeyDown(event, index)}
                    className={[
                      "min-h-11 rounded-lg px-1 text-[11px] font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      selected
                        ? "bg-foreground/20 text-foreground"
                        : "bg-foreground/[.06] text-foreground/60 hover:bg-foreground/10",
                    ].join(" ")}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </div>

            {CAMERA_CATEGORIES.map((item) => {
              const selected = category === item.id;
              const tabId = panelId + "-" + item.id + "-tab";
              const tabPanelId = panelId + "-" + item.id + "-panel";
              return (
                <div
                  key={item.id}
                  id={tabPanelId}
                  role="tabpanel"
                  aria-labelledby={tabId}
                  hidden={!selected}
                >
                  <p className="mt-1.5 text-[11px] text-foreground/50">{item.description}</p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {camerasForCategory(item.id).map((option) => {
                      const active = option.id === camera;
                      const favorite = broadcast.favorites.includes(option.id);
                      return (
                        <div
                          key={option.id}
                          className={[
                            "group relative min-h-[4.5rem] rounded-md border p-2 text-left transition-colors motion-reduce:transition-none",
                            active
                              ? "border-primary/60 bg-primary/15"
                              : "border-foreground/10 bg-foreground/[.045] hover:bg-foreground/[.09]",
                          ].join(" ")}
                        >
                          <Button
                            variant="ghost"
                            type="button"
                            onClick={() => selectCamera(option.id)}
                            className="block h-auto min-h-11 w-full min-w-0 whitespace-normal rounded-lg px-1 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
                            aria-pressed={active}
                            title={option.description}
                          >
                            <span className="flex min-h-11 items-center gap-1.5 pr-10 font-display text-xs uppercase tracking-wide text-foreground [&>svg]:shrink-0">
                              {option.cinematicTreatment ? (
                                <Sparkles size={12} className="text-primary" />
                              ) : (
                                <Camera size={12} />
                              )}
                              {option.label}
                            </span>
                            <span className="mt-1 block text-[11px] leading-snug text-foreground/55">
                              {option.description}
                            </span>
                          </Button>
                          <Button
                            variant="ghost"
                            type="button"
                            onClick={() => toggleBroadcastFavorite(option.id)}
                            aria-label={
                              favorite
                                ? "Remover " + option.label + " dos favoritos"
                                : "Favoritar " + option.label
                            }
                            aria-pressed={favorite}
                            className={[
                              "absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                              favorite
                                ? "bg-primary/20 text-primary"
                                : "text-foreground/35 hover:bg-foreground/10 hover:text-foreground/70",
                            ].join(" ")}
                          >
                            <Star size={12} fill={favorite ? "currentColor" : "none"} />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 border-t border-foreground/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-display text-[11px] uppercase tracking-[0.2em] text-foreground/50">
                <Gauge size={12} /> Qualidade
              </p>
              <span className="rounded-full bg-foreground/10 px-2 py-1 text-[11px] capitalize text-foreground/75">
                {visual.frameTarget === 120 && !isCoarsePointer()
                  ? "120 FPS"
                  : qualityLabel(visual.quality, deviceQuality)}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-foreground/50">
              Perfil atual:{" "}
              <span className="capitalize text-foreground/80">
                {visual.frameTarget === 120 && !isCoarsePointer()
                  ? "120 FPS"
                  : qualityLabel(visual.quality, deviceQuality)}
              </span>
              . Auto protege o frame time antes de reduzir a leitura do jogo.
            </p>
            {!isCoarsePointer() && (
              <Button
                variant="outline"
                type="button"
                aria-pressed={visual.frameTarget === 120}
                className="my-2 min-h-11 w-full justify-between"
                onClick={() => {
                  const next = setVisual(
                    visual.frameTarget === 120
                      ? { frameTarget: "auto" }
                      : graphicsPresetPatch("performance120"),
                  );
                  onQualityPreferenceChange?.(next.quality);
                }}
              >
                <span>{copy.smoothMode}</span>
                <span className="font-mono text-xs">
                  {copy.smoothModeScale} {visual.frameTarget === 120 ? "✓" : ""}
                </span>
              </Button>
            )}
            <div className="mt-2 grid grid-cols-5 gap-1">
              {QUALITY_OPTIONS.map((option) => {
                const active =
                  option.id === visual.quality && (visual.frameTarget !== 120 || isCoarsePointer());
                return (
                  <Button
                    variant="ghost"
                    key={option.id}
                    type="button"
                    onClick={() => setQualityPreference(option.id)}
                    title={option.description}
                    aria-pressed={active}
                    className={`min-h-11 rounded-lg px-1 text-[11px] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-foreground/[.07] text-foreground/65 hover:bg-foreground/15"
                    }`}
                  >
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </div>

          {broadcast.favorites.length > 0 ? (
            <div className="mt-3 border-t border-foreground/10 pt-3">
              <p className="font-display text-[11px] uppercase tracking-[0.2em] text-foreground/50">
                Favoritos
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {broadcast.favorites.map((favorite) => {
                  const option = cameraOption(favorite);
                  return (
                    <Button
                      variant="ghost"
                      key={favorite}
                      type="button"
                      onClick={() => selectCamera(favorite)}
                      className={`min-h-11 rounded-full border px-2.5 py-1.5 text-[11px] transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                        favorite === camera
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-foreground/10 bg-foreground/[.04] text-foreground/70 hover:bg-foreground/10"
                      }`}
                    >
                      {option.shortLabel}
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {open ? (
            <Suspense fallback={null}>
              <BroadcastCameraControls sim={sim} />
            </Suspense>
          ) : null}
        </PopoverContent>
      </div>
    </Popover>
  );
}
