import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectGrassChunkContacts } from "./grass-chunk-contacts";

type Player = { x: number; z: number; sentOff: boolean };
function slots(count = 22) {
  return Array.from({ length: count }, () => new THREE.Vector3(999, 999, 999));
}

describe("selectGrassChunkContacts", () => {
  it("keeps the same physical influence radius at the chunk boundary", () => {
    const outputs = slots();
    const players: Player[] = [
      { x: 0, z: 0, sentOff: false },
      { x: 10.55, z: 0, sentOff: false },
      { x: 0, z: -8.55, sentOff: false },
      { x: 10.58, z: 0, sentOff: false },
      { x: 0, z: -8.58, sentOff: false },
      { x: 45, z: 40, sentOff: false },
    ];
    const count = selectGrassChunkContacts(players, 0, 0, 10, 8, outputs);
    expect(count).toBe(3);
    expect(outputs.slice(0, count).map((v) => [v.x, v.y, v.z])).toEqual([
      [0, 0, 0],
      [10.55, 0, 0],
      [0, 0, -8.55],
    ]);
    expect(outputs[3]!.x).toBe(999);
  });

  it("skips sent-off athletes and corrupted coordinates, with no allocations per frame", () => {
    const outputs = slots(2);
    const players: Player[] = [
      { x: 0, z: 0, sentOff: true },
      { x: NaN, z: 0, sentOff: false },
      { x: 1, z: Infinity, sentOff: false },
      { x: 1, z: 2, sentOff: false },
      { x: 2, z: 3, sentOff: false },
      { x: 3, z: 4, sentOff: false },
    ];
    expect(selectGrassChunkContacts(players, 0, 0, 10, 8, outputs)).toBe(2);
    expect(outputs.map((v) => [v.x, v.y, v.z])).toEqual([
      [1, 0, 2],
      [2, 0, 3],
    ]);
  });

  it("never removes a contact that can affect a blade inside the chunk", () => {
    const players: Player[] = [];
    let seed = 73420;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 22; i++)
      players.push({ x: (random() - 0.5) * 80, z: (random() - 0.5) * 80, sentOff: false });
    const outputs = slots(22);
    for (let centerX = -20; centerX <= 20; centerX += 10)
      for (let centerZ = -20; centerZ <= 20; centerZ += 10) {
        const n = selectGrassChunkContacts(players, centerX, centerZ, 5, 5, outputs);
        const retained = new Set(outputs.slice(0, n).map((v) => `${v.x}:${v.z}`));
        for (const player of players) {
          const dx = Math.max(0, Math.abs(player.x - centerX) - 5);
          const dz = Math.max(0, Math.abs(player.z - centerZ) - 5);
          if (Math.hypot(dx, dz) <= Math.sqrt(0.314))
            expect(retained.has(`${player.x}:${player.z}`)).toBe(true);
        }
      }
  });
});
