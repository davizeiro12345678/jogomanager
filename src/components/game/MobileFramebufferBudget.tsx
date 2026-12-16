import { matchPixelRatio } from "@/game/high-refresh";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import type { GraphicsTier } from "@/game/contracts/graphics-profile";
import { isCoarsePointer } from "@/game/device";
import { mobileFramebufferRatio, mobileFramebufferSize } from "@/game/mobile-render-budget";

/** Bound actual canvas pixels on resize/rotation, including high-DPR phones. */
export function MobileFramebufferBudget({
  tier,
  requested,
  performanceScale,
}: {
  tier: GraphicsTier;
  performanceScale?: number | null;
  requested: number | [number, number];
}) {
  const {
    size,
    viewport: { dpr, initialDpr },
    setDpr,
  } = useThree();
  useLayoutEffect(() => {
    if (performanceScale != null) {
      const next = matchPixelRatio(
        size.width,
        size.height,
        window.devicePixelRatio,
        performanceScale,
      );
      if (Math.abs(next - dpr) > 0.0001) setDpr(next);
      return;
    }
    if (!isCoarsePointer()) return;
    const budget = mobileFramebufferSize(tier);
    const target = Array.isArray(requested)
      ? Math.max(requested[0], Math.min(initialDpr, requested[1]))
      : requested;
    const next = mobileFramebufferRatio(size.width, size.height, target, budget);
    if (Math.abs(next - dpr) > 0.0001) setDpr(next);
  }, [performanceScale, tier, requested, size.width, size.height, initialDpr, dpr, setDpr]);
  return null;
}
