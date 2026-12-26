// On its own so that starting a career does not download the training rules.

/**
 * The rating a player can grow to: his saved potential, or six points above where he
 * started. Everything that reads or raises the ceiling starts from this one.
 */
export function growthCeiling(p: {
  ovr: number;
  potential?: number | undefined;
  developmentBase?: { ovr: number } | undefined;
}): number {
  return Number.isFinite(p.potential)
    ? p.potential!
    : Math.min(99, (p.developmentBase?.ovr ?? p.ovr) + 6);
}
