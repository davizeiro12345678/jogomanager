import { prefersReducedMotion, watchReducedMotion } from "@/game/device";
import { useEffect, useRef } from "react";

/** The player's motion choice as a ref: frame loops read it without a query. */
export function useReducedMotionRef() {
  const still = useRef<boolean | null>(null);
  still.current ??= prefersReducedMotion();
  useEffect(
    () =>
      watchReducedMotion((reduced) => {
        still.current = reduced;
      }),
    [],
  );
  return still;
}
