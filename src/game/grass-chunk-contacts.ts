/** Render-only broadphase for procedural grass contact. Each chunk owns a
 * fixed world-space axis-aligned rectangle. A player outside the rectangle
 * expanded by the GLSL contact radius cannot affect any of its blades.
 * Reuse preallocated uniforms: no sorting, allocations or nondeterminism. */
export type GrassContactPlayer = Readonly<{
  x: number;
  z: number;
  sentOff?: boolean;
}>;

export type GrassContactSlot = {
  set: (x: number, y: number, z: number) => unknown;
};

/** Equal to the shader's conservative squared-distance broadphase (0.314). */
export const GRASS_CONTACT_RADIUS = Math.sqrt(0.314);

export function selectGrassChunkContacts(
  players: readonly GrassContactPlayer[],
  centerX: number,
  centerZ: number,
  halfWidth: number,
  halfDepth: number,
  output: readonly GrassContactSlot[],
): number {
  if (
    !Number.isFinite(centerX) ||
    !Number.isFinite(centerZ) ||
    !Number.isFinite(halfWidth) ||
    !Number.isFinite(halfDepth) ||
    halfWidth < 0 ||
    halfDepth < 0
  )
    return 0;
  const width = halfWidth + GRASS_CONTACT_RADIUS;
  const depth = halfDepth + GRASS_CONTACT_RADIUS;
  let count = 0;
  for (const player of players) {
    if (player.sentOff || !Number.isFinite(player.x) || !Number.isFinite(player.z)) continue;
    if (Math.abs(player.x - centerX) > width || Math.abs(player.z - centerZ) > depth) continue;
    if (count === output.length) break;
    output[count++]!.set(player.x, 0, player.z);
  }
  return count;
}
