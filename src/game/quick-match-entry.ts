import { isMatchWorkerStartupRequested, markMatchWorkerStartup } from "./match-worker-startup";

let pending: Promise<typeof import("@/components/game/QuickLive")> | undefined;

/** Share intent and click preparation; world setup completes before live play. */
export function loadQuickLive() {
  if (pending) return pending;
  const trace = isMatchWorkerStartupRequested(globalThis.location?.search);
  markMatchWorkerStartup(trace, "quick-entry-requested");
  const page = import("@/components/game/QuickLive");
  if (trace) {
    void page.then(
      () => markMatchWorkerStartup(trace, "quick-page-ready"),
      () => undefined,
    );
  }
  const world = import("../lib/world").then((module) => {
    module.default();
    markMatchWorkerStartup(trace, "quick-world-ready");
  });
  const stylesheet = import("../lib/game-stylesheet")
    .then((sheet) => sheet.ensureGameStylesheet())
    .then((styled) => {
      markMatchWorkerStartup(trace, styled ? "quick-style-ready" : "quick-style-failed");
      return styled;
    });
  return (pending = Promise.all([page, world, stylesheet]).then(
    ([module, , styled]) => {
      if (!styled) pending = undefined;
      markMatchWorkerStartup(trace, "quick-entry-ready");
      return module;
    },
    (error: unknown) => {
      pending = undefined;
      throw error;
    },
  ));
}
