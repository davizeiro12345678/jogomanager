import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  acquireRig,
  createMatchRigPool,
  rigRetainedBytes,
  type PooledMatchRig,
} from "./match-rig-pool";
import type { RigSkin } from "./rig-skin";

describe("match-owned dormant rig budget", () => {
  it("reuses the desktop roster across cuts but still caps memory and releases every slot", () => {
    const pool = createMatchRigPool(true);
    let disposed = 0;
    const rig = (mb: number) => ({
      value: { skin: {}, retainMaterials() {} } as unknown as PooledMatchRig,
      estimatedBytes: mb * 1024 * 1024,
      dispose() {
        disposed++;
      },
    });
    for (let i = 0; i < 22; i++) pool.acquire(String(i), () => rig(3)).release();
    for (let i = 0; i < 36; i++) pool.advanceCycle();
    for (let i = 0; i < 22; i++) pool.acquire(String(i), () => rig(3)).release();
    expect(pool.stats).toMatchObject({ created: 22, reused: 22, dormantEntries: 22 });
    pool.acquire("sub", () => rig(12)).release();
    expect(pool.stats.dormantBytes).toBeLessThanOrEqual(72 * 1024 * 1024);
    expect(pool.stats.dormantEntries).toBeLessThanOrEqual(22);
    pool.dispose();
    expect(disposed).toBe(23);
  });
  it("counts shared backing buffers once and includes retained garment morphs and bone matrices", () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    geometry.setIndex(new THREE.Uint16BufferAttribute(new Uint16Array([0, 1, 2]), 1));
    geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(new Float32Array(9), 3)];
    const skin = {
      all: [{ geometry }, { geometry }],
      bones: [new THREE.Bone()],
    } as unknown as RigSkin;
    expect(rigRetainedBytes(skin)).toBe(9 * 4 * 3 + 3 * 2 + 3 * 16 * 8);
    geometry.dispose();
  });
  it("retains at most twelve inactive atlases beside the active match roster", () => {
    const pool = createMatchRigPool();
    let disposed = 0;
    for (let index = 0; index < 15; index++) {
      const value = { skin: {}, retainMaterials() {} } as unknown as PooledMatchRig;
      pool
        .acquire(String(index), () => ({
          value,
          estimatedBytes: 100,
          dispose: () => {
            disposed++;
          },
        }))
        .release();
    }
    expect(pool.stats).toMatchObject({ dormantEntries: 12, dormantBytes: 1200, activeLeases: 0 });
    expect(disposed).toBe(3);
    pool.dispose();
    expect(disposed).toBe(15);
  });

  it("frees a rig built while an equal one returned to the pool", () => {
    const pool = createMatchRigPool();
    const rig = () => ({ dispose: vi.fn() }) as unknown as RigSkin;
    const take = (skin: RigSkin) =>
      acquireRig(pool, "same", skin, () => ({
        value: { skin, retainMaterials: vi.fn() },
        estimatedBytes: 1,
        dispose: () => skin.dispose(),
      }));
    const first = rig();
    take(first).release();
    const late = rig();
    expect(take(late).value.skin).toBe(first);
    expect(late.dispose).toHaveBeenCalledTimes(1);
    expect(first.dispose).not.toHaveBeenCalled();
    pool.dispose();
  });
});
