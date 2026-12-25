import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { buildArenaArchitecture } from "@/components/game/stadium/arena-architecture-builder";
import { shouldShowCameraSideRoof } from "./stadium-near-roof-visibility";

describe("broadcast grandstand roof occlusion", () => {
  it("reproduces roof slab intersections with the bottom of the TV image", () => {
    for (const rings of [3, 4, 5, 6, 7]) {
      const outer = 9 + rings * 1.5;
      const height = 2 + rings * 1.45 + 7;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(FIELD_X * 2 + 36, 0.6, 12));
      slab.position.set(0, height, FIELD_Z + outer + 4);
      slab.updateMatrixWorld();
      const camera = new THREE.PerspectiveCamera(45, 1280 / 720, 0.1, 500);
      camera.position.set(0, 37, 68);
      camera.lookAt(0, 1.1, 0);
      camera.updateMatrixWorld();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(0, -0.9), camera);
      expect(ray.intersectObject(slab).length).toBeGreaterThan(0);
      slab.geometry.dispose();
    }
  });

  it.each([3, 4, 5, 6, 7])(
    "suppresses only the camera-side slab for elevated outside TV position (%i rings)",
    (rings) => {
      const position = new THREE.Vector3(0, 37, 68);
      const forward = new THREE.Vector3(0, -0.47, -0.88);
      expect(shouldShowCameraSideRoof(position, forward, rings)).toBe(false);
      expect(position.toArray()).toEqual([0, 37, 68]);
    },
  );

  it("keeps roofing for interior cameras, low shots and shots facing the stands", () => {
    expect(
      shouldShowCameraSideRoof(
        new THREE.Vector3(0, 37, FIELD_Z + 8),
        new THREE.Vector3(0, -0.6, -0.8),
        5,
      ),
    ).toBe(true);
    expect(
      shouldShowCameraSideRoof(new THREE.Vector3(0, 3.5, 68), new THREE.Vector3(0, 0, -1), 5),
    ).toBe(true);
    // Preserve the manually selected high tower camera, above the roof.
    expect(
      shouldShowCameraSideRoof(
        new THREE.Vector3(0, 58, FIELD_Z + 28),
        new THREE.Vector3(0, -0.6, -0.8),
        5,
      ),
    ).toBe(true);
    expect(
      shouldShowCameraSideRoof(new THREE.Vector3(0, 37, 68), new THREE.Vector3(0, 0, 1), 5),
    ).toBe(true);
    expect(
      shouldShowCameraSideRoof(new THREE.Vector3(0, 37, -68), new THREE.Vector3(0, 0, 1), 5),
    ).toBe(true);
  });

  it.each(["default", "modern", "grand", "monumental"] as const)(
    "hides the near roof from a lens level with its lowest steel (%s)",
    (family) => {
      for (const rings of [4, 8, 11, 16]) {
        const arena = buildArenaArchitecture(rings, "#329954", false, family, "total", "modelled");
        const steel = new THREE.Box3();
        for (const { geometry } of arena.cameraSideMeshes) {
          geometry.computeBoundingBox();
          steel.union(geometry.boundingBox!);
        }
        const lens = new THREE.Vector3(0, steel.min.y - 0.1, steel.min.z + 0.1);
        expect(shouldShowCameraSideRoof(lens, new THREE.Vector3(0, -0.3, -0.95), rings)).toBe(
          false,
        );
        for (const mesh of [...arena.meshes, ...arena.cameraSideMeshes]) mesh.geometry.dispose();
        arena.materials.forEach((material) => material.dispose());
      }
    },
  );

  it("fails conservatively for invalid camera samples", () => {
    expect(
      shouldShowCameraSideRoof(
        new THREE.Vector3(0, Number.NaN, 68),
        new THREE.Vector3(0, 0, -1),
        5,
      ),
    ).toBe(true);
    expect(
      shouldShowCameraSideRoof(
        new THREE.Vector3(0, 37, 68),
        new THREE.Vector3(0, 0, Number.NaN),
        5,
      ),
    ).toBe(true);
  });
});
