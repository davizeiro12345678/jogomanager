import * as THREE from "three";

export type SurfaceFinish = Readonly<{ roughness: number; metalness: number }>;

/** Position of a finish in the list, added when it is new. */
export function finishSlot(finishes: SurfaceFinish[], finish: SurfaceFinish): number {
  const known = finishes.findIndex(
    (item) => item.roughness === finish.roughness && item.metalness === finish.metalness,
  );
  return known < 0
    ? finishes.push({ roughness: finish.roughness, metalness: finish.metalness }) - 1
    : known;
}

/** Points every vertex of an untextured part at the texel holding its finish. */
export function pointAtFinish(geometry: THREE.BufferGeometry, slot: number, total: number): void {
  const uv = new Float32Array(geometry.getAttribute("position").count * 2);
  for (let index = 0; index < uv.length; index += 2) {
    uv[index] = (slot + 0.5) / total;
    uv[index + 1] = 0.5;
  }
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

/**
 * Lets surfaces that differ only in roughness and metalness share one draw.
 * Each finish is one texel, read through the standard roughnessMap (green) and
 * metalnessMap (blue), so no custom shader is needed. Float texels with nearest
 * filtering return the authored values. The caller disposes the texture.
 */
export function applyFinishes(
  material: THREE.MeshStandardMaterial,
  finishes: readonly SurfaceFinish[],
): THREE.DataTexture {
  const texels = new Float32Array(finishes.length * 4);
  finishes.forEach(({ roughness, metalness }, index) =>
    texels.set([1, roughness, metalness, 1], index * 4),
  );
  const texture = new THREE.DataTexture(
    texels,
    finishes.length,
    1,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.needsUpdate = true;
  material.roughnessMap = material.metalnessMap = texture;
  material.roughness = material.metalness = 1;
  return texture;
}
