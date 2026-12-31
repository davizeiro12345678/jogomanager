import { activeWorldId, DEFAULT_WORLD } from "@/lib/world-scope";

/**
 * What free play leaves on the device besides its save: its own copy of the shared
 * keys and the clubs, players and competitions edited in its world. Nothing of the
 * normal career ends in ".sandbox" or belongs to this world.
 */
export async function eraseSandboxLeftovers(world = activeWorldId()) {
  await import("@/game/replay")
    .then(({ eraseSandboxReplays }) => eraseSandboxReplays())
    .catch(() => undefined);
  const mark = `::${world}`;
  const own = (key: string) =>
    key.endsWith(".sandbox") ||
    (world !== DEFAULT_WORLD && (key.endsWith(mark) || key.includes(`${mark}.`)));
  try {
    for (const key of Object.keys(window.localStorage))
      if (own(key)) window.localStorage.removeItem(key);
  } catch {
    // The save itself is already gone; a refused storage has nothing else to show.
  }
}
