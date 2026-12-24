import appCss from "../styles.css?url";

/** The single URL of the full game stylesheet. The root head and the quick
 * match both use this `?url` asset; a second plain `import "@/styles.css"`
 * made the server build name the file differently from the browser build,
 * so every game page linked a missing stylesheet and painted unstyled. */
export const GAME_STYLESHEET_URL = appCss;

let pending: Promise<boolean> | undefined;
const STYLESHEET_ATTEMPT_MS = 4500;

/** Adds the full game stylesheet on lightweight pages, with one bounded retry. */
export function ensureGameStylesheet(): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(true);
  if (pending) return pending;
  const existing = Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
  ).find((link) => link.getAttribute("href") === GAME_STYLESHEET_URL);
  if (existing?.sheet) return Promise.resolve(true);

  pending = new Promise<boolean>((resolve) => {
    function watch(retry: boolean, activeLink?: HTMLLinkElement) {
      const link = activeLink ?? document.createElement("link");
      if (!activeLink) {
        link.rel = "stylesheet";
        link.href = GAME_STYLESHEET_URL;
      }
      const timer = window.setTimeout(onError, STYLESHEET_ATTEMPT_MS);
      function clearHandlers() {
        window.clearTimeout(timer);
        link.removeEventListener("load", onLoad);
        link.removeEventListener("error", onError);
      }
      function finish(loaded: boolean) {
        pending = undefined;
        resolve(loaded);
      }
      function onLoad() {
        clearHandlers();
        finish(true);
      }
      function onError() {
        clearHandlers();
        if (!activeLink) link.remove();
        if (retry) watch(false);
        else finish(false);
      }
      link.addEventListener("load", onLoad);
      link.addEventListener("error", onError);
      if (!activeLink) document.head.appendChild(link);
    }
    watch(true, existing);
  });
  return pending;
}
