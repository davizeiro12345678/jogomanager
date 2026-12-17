import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createFloodlightBeams } from "./floodlight-beam";
import { FLOODLIGHTS } from "./floodlight-layout";

describe("instanced atmospheric floodlights", () => {
  const { mesh, geometry, material } = createFloodlightBeams("#dcebff", 1.35);
  it("keeps each real lamp aperture and target aligned", () => {
    const matrix = new THREE.Matrix4();
    expect(mesh.count).toBe(FLOODLIGHTS.length);
    FLOODLIGHTS.forEach(({ aperture, target }, i) => {
      mesh.getMatrixAt(i, matrix);
      const top = new THREE.Vector3(0, 0.5, 0).applyMatrix4(matrix);
      const bottom = new THREE.Vector3(0, -0.5, 0).applyMatrix4(matrix);
      expect(top.distanceTo(new THREE.Vector3(...aperture))).toBeLessThan(0.0001);
      expect(bottom.distanceTo(new THREE.Vector3(...target))).toBeLessThan(0.0001);
    });
  });
  it("uses one cullable transparent submission without shadow or depth writes", () => {
    expect(mesh.frustumCulled).toBe(true);
    expect(mesh.boundingSphere?.radius).toBeGreaterThan(40);
    expect(mesh.castShadow).toBe(false);
    expect(geometry.getAttribute("beamPhase").count).toBe(FLOODLIGHTS.length);
    expect(material.side).toBe(THREE.DoubleSide);
    expect(material.forceSinglePass).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.uniforms["uHaze"]?.value).toBe(1.35);
  });
});
