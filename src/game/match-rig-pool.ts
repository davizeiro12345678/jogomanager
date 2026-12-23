import { createDormantResourcePool } from "./dormant-resource-pool";
import type { RigSkin } from "./rig-skin";
import type { PlayerMaterials } from "./player-materials";

export interface PooledMatchRig {
  skin: RigSkin;
  retainMaterials: (materials: PlayerMaterials) => void;
}
export type MatchRigPool = ReturnType<typeof createDormantResourcePool<string, PooledMatchRig>>;

/** Desktop Alta, Cinema and the 120 profile revisit both teams in a few seconds.
 * With room for 12 rigs, 25 s in the goal camera built 54 of them and threw 45
 * away, at about 100 ms each. Retain one roster there instead: the pool holds
 * only athletes already met, and the visible draw budget does not change. */
export function createMatchRigPool(retainRoster = false): MatchRigPool {
  return createDormantResourcePool<string, PooledMatchRig>({
    maxDormantEntries: retainRoster ? 22 : 12,
    maxDormantBytes: (retainRoster ? 72 : 16) * 1024 * 1024,
    maxIdleCycles: retainRoster ? 96 : 2,
  });
}

/** Takes the pooled rig for the key, or stores the one just built. When an equal
 * rig returned to the pool meanwhile, the new one is freed: it already counts
 * as an owner of shared materials that could then never be released. */
export function acquireRig(
  pool: MatchRigPool,
  key: string,
  built: RigSkin | undefined,
  create: Parameters<MatchRigPool["acquire"]>[1],
): ReturnType<MatchRigPool["acquire"]> {
  const lease = pool.acquire(key, create);
  if (built && lease.value.skin !== built) built.dispose();
  return lease;
}

export function rigRetainedBytes(skin: RigSkin): number {
  const buffers = new Set<ArrayBufferLike>();
  for (const group of skin.all) {
    const geometry = group.geometry;
    const attributes = [
      ...Object.values(geometry.attributes),
      ...Object.values(geometry.morphAttributes).flat(),
      geometry.index,
    ];
    for (const attribute of attributes) {
      if (!attribute) continue;
      const array = "data" in attribute ? attribute.data.array : attribute.array;
      buffers.add(array.buffer);
    }
  }
  // Bone matrices are owned too. Texture maps remain in their existing,
  // separately bounded shared material/texture caches.
  let bytes = skin.bones.length * 3 * 16 * 8;
  for (const buffer of buffers) bytes += buffer.byteLength;
  return bytes;
}
