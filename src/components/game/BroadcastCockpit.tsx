import { Camera, ChevronDown, Clapperboard } from "lucide-react";
import { lazy, Suspense, useEffect, useId, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { CameraMode } from "@/game/camera-modes";
import type { SimView } from "@/game/sim-contracts";
import { type QualityPref, useVisual } from "@/game/visual-settings";
import { cameraNames } from "@/i18n/camera-messages";
import { useT } from "@/i18n/provider";

const BroadcastPanel = lazy(() =>
  import("@/features/match/BroadcastPanel").then((module) => ({ default: module.BroadcastPanel })),
);

export type DeviceQuality = "baixa" | "media" | "alta";

export interface BroadcastCockpitProps {
  camera: CameraMode;
  deviceQuality: DeviceQuality;
  onCameraChange: (camera: CameraMode) => void;
  onQualityPreferenceChange?: (quality: QualityPref) => void;
  sim?: SimView;
  className?: string;
}

/**
 * The camera button of the match. What it opens is downloaded with the first
 * press: the match itself starts without it.
 */
export function BroadcastCockpit({ className = "", ...panel }: BroadcastCockpitProps) {
  const { lang, t } = useT();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const { broadcast } = useVisual();
  const [framed, setFramed] = useState(false);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void import("@/game/camera-interaction").then((mod) => {
      if (!active) return;
      const sync = () => setFramed(!mod.isCameraInteractionUntouched(mod.getCameraInteraction()));
      sync();
      unsubscribe = mod.subscribeCameraInteraction(sync);
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const name = cameraNames(lang)[panel.camera];
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <div className={`relative ${className}`}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${t("match.camera")}: ${name}`}
            className="flex min-h-11 items-center gap-2 px-3 text-sm"
          >
            {broadcast.directorAuto ? (
              <Clapperboard size={16} aria-hidden="true" className="text-primary" />
            ) : (
              <Camera size={16} aria-hidden="true" />
            )}
            <span>{name}</span>
            {framed ? <i aria-hidden="true" className="h-2 w-2 rounded-full bg-info" /> : null}
            <ChevronDown size={14} aria-hidden="true" className={open ? "rotate-180" : ""} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          sideOffset={12}
          aria-labelledby={titleId}
          className="z-[70] max-h-[calc(100dvh-12rem)] w-[min(24rem,calc(100vw-1.5rem))] overflow-y-auto"
        >
          <Suspense
            fallback={
              <p role="status" className="text-sm text-muted-foreground">
                {t("common.loading")}
              </p>
            }
          >
            <BroadcastPanel {...panel} titleId={titleId} onClose={() => setOpen(false)} />
          </Suspense>
        </PopoverContent>
      </div>
    </Popover>
  );
}
