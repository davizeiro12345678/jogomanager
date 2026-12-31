import * as THREE from "three";

let cached: THREE.Texture | null = null;

/** Radial falloff for player contact shadows: a hard disc reads as a dark coin on the pitch. */
export function softShadowTexture(): THREE.Texture {
  if (cached) return cached;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(2,8,4,0.97)");
  g.addColorStop(0.28, "rgba(4,10,6,0.84)");
  g.addColorStop(0.58, "rgba(5,12,7,0.36)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cached = new THREE.CanvasTexture(canvas);
  cached.colorSpace = THREE.NoColorSpace;
  cached.generateMipmaps = false;
  cached.minFilter = THREE.LinearFilter;
  return cached;
}
