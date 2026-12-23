const visiblePublicShell =
  document.documentElement.dataset["publicShell"] === "true" && !document.hidden;

// Public pages arrive complete from the server. Give the browser a rendering
// opportunity before requesting the hydration graph: when cached or nearby
// scripts finish first, they compete with the first paint. Hidden tabs never
// depend on animation callbacks, which browsers can pause in the background.
const painted = visiblePublicShell
  ? new Promise<void>((resolve) => {
      const finish = () => {
        document.removeEventListener("visibilitychange", finishWhenHidden);
        document.removeEventListener("DOMContentLoaded", afterPaint);
        resolve();
      };
      const afterPaint = () => {
        if (performance.getEntriesByName("first-contentful-paint").length) finish();
        else requestAnimationFrame(() => requestAnimationFrame(finish));
      };
      const finishWhenHidden = () => {
        if (document.hidden) finish();
      };
      document.addEventListener("visibilitychange", finishWhenHidden);
      if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", afterPaint, { once: true });
      else afterPaint();
    })
  : Promise.resolve();

void painted.then(() => import("./hydrate-app")).then(({ hydrateApp }) => hydrateApp());

export {};
