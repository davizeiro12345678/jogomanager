import * as THREE from "three";

/** Standing leaves for native WebGPU. WebGL2 grows its sward in GLSL instead. */
export function createGrassBladeMaterial(color: string, wet: number) {
  const wetness = THREE.MathUtils.clamp(Number.isFinite(wet) ? wet : 0, 0, 1);
  return new THREE.MeshStandardMaterial({
    // Wet blades reflect less diffuse light and have smoother surfaces.
    color: new THREE.Color(color).multiplyScalar(1 - wetness * 0.24),
    roughness: 0.9 - wetness * 0.18,
    metalness: 0,
    // Colour arrives per instance. Asking for a vertex attribute this geometry
    // does not have made WebGL read zeros and painted every blade black.
    vertexColors: false,
    side: THREE.DoubleSide,
  });
}
