import * as THREE from "three";

let texture: THREE.DataTexture | undefined;

/** Shared soft starburst + anamorphic flare: avoids square sprite artifacts. */
export function lightGlowTexture() {
  if (texture) return texture;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const radius = Math.hypot(nx, ny);
      const theta = Math.atan2(ny, nx);
      const core = 0.85 * Math.exp(-radius * radius * 11);
      const halo = 0.35 * Math.exp(-radius * radius * 4.2);
      const star =
        Math.pow(Math.abs(Math.cos(3 * theta)), 18) *
        Math.exp(-radius * 3.4) *
        (1 - THREE.MathUtils.smoothstep(radius, 0.45, 0.98)) *
        0.3;
      const streak =
        Math.exp(-Math.abs(ny) * 20) *
        Math.exp(-nx * nx * 2.2) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(nx), 0.52, 0.98)) *
        0.24;
      const edge = 1 - THREE.MathUtils.smoothstep(radius, 0.74, 1);
      const alpha = Math.min(1, (core + halo + star + streak) * edge);
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
