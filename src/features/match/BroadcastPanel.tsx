import { Clapperboard, Star, X } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { BroadcastCockpitProps } from "@/components/game/BroadcastCockpit";
import {
  CAMERA_CATEGORIES,
  cameraOption,
  camerasForCategory,
  type CameraCategory,
  type CameraMode,
} from "@/game/camera-modes";
import { isCoarsePointer } from "@/game/device";
import { graphicsPresetPatch } from "@/game/graphics-presets";
import {
  setBroadcastPreferences,
  setVisual,
  toggleBroadcastFavorite,
  useVisual,
  type QualityPref,
} from "@/game/visual-settings";
import { broadcastMessages } from "@/i18n/broadcast-messages";
import { cameraNames } from "@/i18n/camera-messages";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";

import { BroadcastCameraControls } from "./BroadcastCameraControls";

const QUALITIES: readonly QualityPref[] = ["auto", "baixa", "media", "alta", "cinema"];

/** Cameras, automatic director, picture quality and framing of the match. */
export function BroadcastPanel({
  camera,
  deviceQuality,
  onCameraChange,
  onQualityPreferenceChange,
  sim,
  titleId,
  onClose,
}: Omit<BroadcastCockpitProps, "className"> & { titleId: string; onClose: () => void }) {
  const { lang } = useT();
  const words = broadcastMessages(lang);
  const names = cameraNames(lang);
  const { broadcast, frameTarget, quality } = useVisual();
  const [kind, setKind] = useState<CameraCategory>(() => cameraOption(camera).category);
  const coarse = isCoarsePointer();
  const smooth = frameTarget === 120 && !coarse;

  // The director and the match shortcuts change the camera outside this panel.
  // The open tab follows the camera that is on screen.
  useEffect(() => setKind(cameraOption(camera).category), [camera]);

  function choose(next: CameraMode) {
    setBroadcastPreferences({ camera: next, directorAuto: next === "director" });
    onCameraChange(next);
  }

  const now = smooth
    ? words.smooth
    : quality === "auto"
      ? `${words.quality_auto} · ${words[`quality_${deviceQuality}`]}`
      : words[`quality_${quality}`];

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="font-semibold">
            {words.title}
          </h2>
          <p className="text-sm text-muted-foreground">{words.hint}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label={words.close}>
          <X aria-hidden="true" />
        </Button>
      </header>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span>
          <span className="flex items-center gap-2 font-semibold">
            <Clapperboard size={16} aria-hidden="true" className="text-primary" />
            {words.auto}
          </span>
          <span className="text-muted-foreground">
            {broadcast.directorAuto ? words.autoOn : words.autoOff}
          </span>
        </span>
        <Switch
          checked={broadcast.directorAuto}
          onCheckedChange={(on) =>
            choose(on ? "director" : camera === "director" ? "broadcast" : camera)
          }
          aria-label={words.auto}
        />
      </label>

      <section aria-label={words.cameras}>
        <h3 className="mb-2 text-sm font-semibold">{words.cameras}</h3>
        <Tabs value={kind} onValueChange={(value) => setKind(value as CameraCategory)}>
          <TabsList aria-label={words.kinds} className="flex w-full">
            {CAMERA_CATEGORIES.map(({ id }) => (
              <TabsTrigger key={id} value={id} className="flex-1 px-2">
                {words[`kind_${id}`]}
              </TabsTrigger>
            ))}
          </TabsList>
          {CAMERA_CATEGORIES.map(({ id }) => (
            <TabsContent key={id} value={id}>
              <ul className="grid gap-2">
                {camerasForCategory(id).map((option) => {
                  const favourite = broadcast.favorites.includes(option.id);
                  const name = names[option.id];
                  return (
                    <li
                      key={option.id}
                      className="flex items-center gap-1 rounded-lg border border-border has-[[data-camera][aria-pressed=true]]:border-primary has-[[data-camera][aria-pressed=true]]:bg-primary/15"
                    >
                      <button
                        type="button"
                        data-camera=""
                        aria-pressed={option.id === camera}
                        onClick={() => choose(option.id)}
                        className="min-h-11 min-w-0 flex-1 px-3 py-2 text-start text-sm"
                      >
                        <span className="block font-semibold">{name}</span>
                        <span className="block text-muted-foreground">
                          {words[`about_${option.id}`]}
                        </span>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-pressed={favourite}
                        aria-label={fillMessage(favourite ? words.unfavourite : words.favourite, {
                          name,
                        })}
                        onClick={() => toggleBroadcastFavorite(option.id)}
                        className={favourite ? "text-primary" : "text-muted-foreground"}
                      >
                        <Star aria-hidden="true" fill={favourite ? "currentColor" : "none"} />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </TabsContent>
          ))}
        </Tabs>
        {broadcast.favorites.length ? (
          <div role="group" aria-label={words.favourites} className="mt-3 flex flex-wrap gap-2">
            {broadcast.favorites.map((id) => (
              <Button
                key={id}
                variant={id === camera ? "default" : "outline"}
                aria-pressed={id === camera}
                onClick={() => choose(id)}
              >
                <Star aria-hidden="true" />
                {names[id]}
              </Button>
            ))}
          </div>
        ) : null}
      </section>

      <section aria-label={words.quality}>
        <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
          {words.quality}
          <span className="font-normal text-muted-foreground">
            {fillMessage(words.now, { name: now })}
          </span>
        </h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {QUALITIES.map((id) => {
            const active = id === quality && !smooth;
            return (
              <Button
                key={id}
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => {
                  setVisual({ quality: id, frameTarget: "auto" });
                  onQualityPreferenceChange?.(id);
                }}
                className="flex-1 px-3"
              >
                {words[`quality_${id}`]}
              </Button>
            );
          })}
        </div>
        {coarse ? null : (
          <Button
            variant={smooth ? "default" : "outline"}
            aria-pressed={smooth}
            className="mt-2 w-full"
            onClick={() => {
              const next = setVisual(
                smooth ? { frameTarget: "auto" } : graphicsPresetPatch("performance120"),
              );
              onQualityPreferenceChange?.(next.quality);
            }}
          >
            {words.smooth}
          </Button>
        )}
        <p className="mt-2 text-sm text-muted-foreground">{words[`about_quality_${quality}`]}</p>
      </section>

      <BroadcastCameraControls sim={sim} />
    </div>
  );
}
