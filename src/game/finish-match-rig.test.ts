import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { AthleteCloth } from "./athlete-cloth";
import { finishMatchRig } from "./finish-match-rig";
import { rigRetainedBytes } from "./match-rig-pool";
import { playerMaterials } from "./player-materials";
import { lookFor, proportionsFor } from "./player-model";
import { buildRigSkin, type RigSkin } from "./rig-skin";

describe("a rig finished for the pool", () => {
  const look = lookFor("packed", "MF", false);
  const P = proportionsFor(look);
  const kit = { base: "#0a8f3c", shorts: "#101418", socks: "#0a8f3c", detail: "#f5f5f2" };
  const mats = playerMaterials(look, { ...kit, pattern: "solid" }, null, "alta");
  const segs = { radial: 12, cap: 4 };
  const shape = { P, look, segs, hi: true, mats, jerseyInk: "#f5f5f2" };
  const build = () => buildRigSkin({ ...shape, handR: P.handR, handMat: mats.skin }, [3, 0, -2]);
  const bones = (skin: RigSkin) =>
    skin.all.map(({ geometry }) => {
      const index = geometry.getAttribute("skinIndex");
      return Array.from({ length: index.count }, (_, i) => [
        index.getX(i),
        index.getY(i),
        index.getZ(i),
        index.getW(i),
      ]);
    });
  const garments = (skin: RigSkin) =>
    skin.all.map(({ geometry }) => geometry.morphAttributes.position?.map(({ array }) => array));

  it("keeps every bone and every fold in less memory", () => {
    const plain = build();
    new AthleteCloth(plain, P, true);
    const packed = build();
    finishMatchRig(packed, P, true);
    expect(bones(packed)).toEqual(bones(plain));
    expect(garments(packed)).toEqual(garments(plain));
    expect(garments(packed).filter(Boolean).length).toBeGreaterThan(1);
    const numbers = bones(plain).flat().length * 4;
    expect(rigRetainedBytes(plain) - rigRetainedBytes(packed)).toBe(numbers * 2);
    for (const { geometry } of packed.all) {
      // three's stand-in class would reach WebGPU as whole numbers.
      const index = geometry.getAttribute("skinIndex");
      expect(index.array.constructor.name).toBe("Float16Array");
      expect(index).not.toBeInstanceOf(THREE.Float16BufferAttribute);
    }
    plain.dispose();
    packed.dispose();
  });

  it("keeps full floats in a browser without the compact array", () => {
    vi.stubGlobal("Float16Array", undefined);
    try {
      const skin = build();
      finishMatchRig(skin, P, true);
      for (const { geometry } of skin.all)
        expect(geometry.getAttribute("skinIndex").array).toBeInstanceOf(Float32Array);
      skin.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
