import appCss from "../styles.css?url";

/** The single URL of the full game stylesheet. The root head and the quick
 * match both use this `?url` asset; a second plain `import "@/styles.css"`
 * made the server build name the file differently from the browser build,
 * so every game page linked a missing stylesheet and painted unstyled. */
export const GAME_STYLESHEET_URL = appCss;

let pending: Promise<boolean> | undefined;

/** Adds the full game stylesheet on lightweight pages, with one bounded retry. */
export function ensureGameStylesheet(): Promise<boolean> {
  if (typeof document === "undefined") return Promise.resolve(true);
  if (pending) return pending;
  if (
    Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).some(
      (link) => link.getAttribute("href") === GAME_STYLESHEET_URL,
    )
  ) {
    return (pending = Promise.resolve(true));
  }

  const request = new Promise<boolean>((resolve) => {
    const append = (retry: boolean) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = GAME_STYLESHEET_URL;
      const clearHandlers = () => {
        link.onload = null;
        link.onerror = null;
      };
      link.onload = () => {
        clearHandlers();
        resolve(true);
      };
      link.onerror = () => {
        clearHandlers();
        link.remove();
        if (retry) {
          append(false);
          return;
        }
        // Keep the match playable and let a future entry retry the asset.
        pending = undefined;
        resolve(false);
      };
      document.head.appendChild(link);
    };
    append(true);
  });
  pending = request;
  return request;
}
