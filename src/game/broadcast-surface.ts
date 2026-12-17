/** Visual only. The shade faux-occlusion uses the same front roof edge and
 * height as StadiumRoof, when there isn't a dynamic shadow pass. */
export function roofPitchShade(
  key: readonly [number, number, number],
  field: readonly [number, number],
  rings: number,
  strength: number,
) {
  const [x, y, z] = key;
  const outer = 9 + rings * 1.5;
  const roofHeight = 9 + rings * 1.45;
  const reach = Math.max(1, y);
  return {
    edgeX: field[0] + outer - 2 - (roofHeight * Math.abs(x)) / reach,
    edgeZ: field[1] + outer - 2 - (roofHeight * Math.abs(z)) / reach,
    sideX: Math.sign(x),
    sideZ: Math.sign(z),
    strength: Math.max(0, Math.min(0.52, strength)),
  };
}

/** Hand-placed paper stays in the runoff, not sparkling across the grass. */
export function touchlineLitter(index: number, fieldZ: number) {
  return ((index & 1) === 0 ? -1 : 1) * (fieldZ + 1.8 + ((index * 53) % 31) * 0.12);
}

/** Approximate twelve thin water patches with a soft irregular perimeter.
 * Interior coverage is stable, and alpha is zero at the polygon boundary. */
export function puddleWaterCoverage(x: number, y: number): number {
  const angle = Math.atan2(y, x);
  const edge = 0.82 + 0.065 * Math.cos(angle * 5 + 0.6) + 0.055 * Math.sin(angle * 8);
  const d = Math.hypot(x, y);
  const fade = Math.max(0, Math.min(1, (edge - d) / 0.24));
  return fade * fade * (3 - 2 * fade);
}
