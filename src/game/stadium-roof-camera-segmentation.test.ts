import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { stadiumRoofStructure } from "./stadium-structure";
import { batchStaticStadium, captureStaticStadiumState } from "./static-stadium-batch";
import { CAMERA_SIDE_ROOF_BATCH_USER_DATA } from "./stadium-near-roof-visibility";

describe("camera-side steel truss split", () => {
  it.each([3, 4, 5, 6, 7, 8, 12])(
    "partitions the original steel mesh without removing geometry (%i rings)",
    (rings) => {
      const all = stadiumRoofStructure(rings, FIELD_X, FIELD_Z);
      const permanent = stadiumRoofStructure(rings, FIELD_X, FIELD_Z, "permanent");
      const nearCamera = stadiumRoofStructure(rings, FIELD_X, FIELD_Z, "camera-side");
      try {
        const count = (geometry: typeof all) => geometry.getAttribute("position").count;
        expect(count(nearCamera)).toBeGreaterThan(0);
        expect(count(permanent) + count(nearCamera)).toBe(count(all));
        const triangles = (geometry: THREE.BufferGeometry) => {
          const positions = geometry.getAttribute("position");
          const normals = geometry.getAttribute("normal");
          const uv = geometry.getAttribute("uv");
          const indices = geometry.getIndex()!;
          const result: string[] = [];
          for (let i = 0; i < indices.count; i += 3) {
            const vertices = [0, 1, 2].map((offset) => {
              const vertex = indices.getX(i + offset);
              return [
                positions.getX(vertex),
                positions.getY(vertex),
                positions.getZ(vertex),
                normals.getX(vertex),
                normals.getY(vertex),
                normals.getZ(vertex),
                uv.getX(vertex),
                uv.getY(vertex),
              ].join(",");
            });
            result.push(vertices.join("|"));
          }
          return result.sort();
        };
        expect([...triangles(permanent), ...triangles(nearCamera)].sort()).toEqual(triangles(all));
        expect(nearCamera.boundingBox?.min.z).toBeGreaterThan(FIELD_Z);
        expect(permanent.boundingBox?.min.z).toBeLessThan(-FIELD_Z);
      } finally {
        all.dispose();
        permanent.dispose();
        nearCamera.dispose();
      }
    },
  );

  it("prevents near-side trusses from crossing the elevated TV foreground ray", () => {
    const permanent = stadiumRoofStructure(5, FIELD_X, FIELD_Z, "permanent");
    const nearCamera = stadiumRoofStructure(5, FIELD_X, FIELD_Z, "camera-side");
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    try {
      const camera = new THREE.PerspectiveCamera(45, 1280 / 720, 0.1, 500);
      camera.position.set(0, 37, 68);
      camera.lookAt(0, 1.1, 0);
      camera.updateMatrixWorld();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(0.65, -0.99), camera);
      expect(ray.intersectObject(new THREE.Mesh(nearCamera, material))).not.toHaveLength(0);
      expect(ray.intersectObject(new THREE.Mesh(permanent, material))).toHaveLength(0);
    } finally {
      permanent.dispose();
      nearCamera.dispose();
      material.dispose();
    }
  });

  it("keeps camera-side steel independent of an enclosing static batch", () => {
    const root = new THREE.Group();
    const cameraSide = new THREE.Group();
    Object.assign(cameraSide.userData, CAMERA_SIDE_ROOF_BATCH_USER_DATA);
    const material = new THREE.MeshStandardMaterial();
    const geometry = new THREE.BoxGeometry();
    const fixedA = new THREE.Mesh(geometry, material);
    const fixedB = new THREE.Mesh(geometry, material);
    const near = new THREE.Mesh(geometry, material);
    fixedB.position.x = 3;
    near.position.x = 6;
    cameraSide.add(near);
    root.add(fixedA, fixedB, cameraSide);
    const cleanup = batchStaticStadium(root);
    try {
      expect(fixedA.visible).toBe(false);
      expect(near.visible).toBe(true);
      const revision = captureStaticStadiumState(root).revision;
      cameraSide.visible = false;
      expect(near.visible).toBe(true);
      expect(captureStaticStadiumState(root).revision).toBe(revision);
      expect(cleanup.changedSources()).toEqual([]);
      cameraSide.visible = true;
      expect(near.visible).toBe(true);
    } finally {
      cleanup();
      geometry.dispose();
      material.dispose();
    }
  });
});
