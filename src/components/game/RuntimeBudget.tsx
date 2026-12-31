import { useGpuFrameTimer } from "./RefreshBudget";
import { useFrame } from "@react-three/fiber";

import { useEffect, useMemo, useRef } from "react";

import { GRAPHICS_PROFILES, type GraphicsTier } from "@/game/contracts/graphics-profile";

import { QualityGovernor } from "@/game/quality-governor";
import { Performance120Governor, type Performance120State } from "@/game/performance-120-governor";
import type { FrameTarget } from "@/game/visual-settings";
import { isCoarsePointer } from "@/game/device";
import { MOBILE_TARGET_P95_MS } from "@/game/mobile-render-budget";

export function RuntimeBudget({
  tier,
  enabled,
  suspended = false,
  frameTarget = "auto",
  onChange,
  onPerformance120Change,
}: {
  tier: GraphicsTier;
  enabled: boolean;
  suspended?: boolean;
  frameTarget?: FrameTarget;
  onChange: (stage: number) => void;
  onPerformance120Change?: (state: Performance120State) => void;
}) {
  const perf120Mode = frameTarget === 120 && tier === "alta" && !isCoarsePointer();
  const governor = useMemo(
    () =>
      new QualityGovernor(
        // 18 ms keeps 60 FPS with room for display jitter, on phones and by choice.
        isCoarsePointer() || frameTarget === 60
          ? MOBILE_TARGET_P95_MS
          : GRAPHICS_PROFILES[tier].targetP95FrameMs,
      ),
    [tier, frameTarget],
  );
  const governor120 = useMemo(
    () => (perf120Mode ? new Performance120Governor() : null),
    [perf120Mode],
  );
  const timer = useGpuFrameTimer(perf120Mode && enabled && !suspended);
  const previous = useRef(0);
  const previous120 = useRef<Performance120State | null>(null);
  const resume = useRef(false);
  useEffect(() => {
    previous.current = 0;
    onChange(0);
    if (governor120 && onPerformance120Change) {
      const initial = governor120.state();
      previous120.current = initial;
      onPerformance120Change(initial);
    }
    if (!enabled) {
      governor.resetWindow();
      governor120?.resetWindow();
    }
    const visibility = () => {
      governor.resetWindow();
      governor120?.resetWindow();
      resume.current = true;
    };
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, [governor, governor120, perf120Mode, onChange, onPerformance120Change, enabled]);
  useEffect(() => {
    // Demand rendering has no regular frame cadence while a match is paused.
    // Keep its chosen budget, then begin a fresh window when play resumes.
    governor.resetWindow();
    governor120?.resetWindow();
    resume.current = true;
  }, [governor, governor120, suspended]);
  useFrame((_, dt) => {
    if (!enabled || suspended || document.hidden) return;
    if (resume.current) {
      resume.current = false;
      return;
    }
    if (governor120 && onPerformance120Change) {
      const next = governor120.sample(dt, timer.current?.());
      if (next !== previous120.current) {
        previous120.current = next;
        onPerformance120Change(next);
        onChange(next.cpuPressure);
      }
      return;
    }
    const stage = governor.sample(dt);
    if (stage !== previous.current) {
      previous.current = stage;
      onChange(stage);
    }
  }, -100);
  return null;
}
