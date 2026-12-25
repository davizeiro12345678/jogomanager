/**
 * The door to the special moments. A screen imports only this file; the card,
 * its rules, its words and its style are downloaded after the page is idle, so
 * opening a page costs none of it. A failed download leaves the page as it is.
 */
import { useEffect, useState, type ComponentProps, type ComponentType } from "react";

/** Milliseconds after the screen is mounted. */
const LONGEST_WAIT = 1500;

function onDemand<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  return function OnDemand(props: Props) {
    const [Content, setContent] = useState<ComponentType<Props> | null>(null);
    useEffect(() => {
      let mounted = true;
      const start = () =>
        void load().then(
          (module) => mounted && setContent(() => module.default),
          () => undefined,
        );
      // A page that never rests would keep the news too long. Safari has no idle
      // callback, and there the wait is always the whole of it.
      const idle = typeof requestIdleCallback === "function";
      const handle = idle
        ? requestIdleCallback(start, { timeout: LONGEST_WAIT })
        : window.setTimeout(start, LONGEST_WAIT);
      return () => {
        mounted = false;
        if (idle) cancelIdleCallback(handle);
        else clearTimeout(handle);
      };
    }, []);
    return Content ? <Content {...props} /> : null;
  };
}

export const CareerMoments = onDemand<ComponentProps<typeof import("./career-moments").default>>(
  () => import("./career-moments"),
);
export const GoalMoments = onDemand<ComponentProps<typeof import("./goal-moments").default>>(
  () => import("./goal-moments"),
);
