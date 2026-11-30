/** Tactical formation reference, not the law-of-offside line.
 * Prefer active nominal defenders; if none are available, use outfield cover.
 * No allocation, random choices, or reliance on a rendering coordinate. */
export function defensiveLineReference(
  players: readonly { side: string; pos: string; x: number; sentOff?: boolean }[],
  side: "home" | "away",
  direction: 1 | -1,
): number {
  let defender = Infinity;
  let fallback = Infinity;
  for (const p of players) {
    if (p.side !== side || p.sentOff || p.pos === "GK" || !Number.isFinite(p.x)) continue;
    const x = p.x * direction;
    fallback = Math.min(fallback, x);
    if (p.pos === "DF") defender = Math.min(defender, x);
  }
  const reference = Number.isFinite(defender) ? defender : fallback;
  return Number.isFinite(reference) ? reference * direction : 0;
}
