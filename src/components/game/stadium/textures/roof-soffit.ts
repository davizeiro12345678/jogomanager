import * as THREE from "three";

/** Galvanized ceiling bays: folded standing seams, interlocking end laps,
 * fasteners and low-contrast runoff. They reuse the existing four roof planes. */
export function createRoofSoffit() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const base = ctx.createLinearGradient(0, 0, 128, 0);
  base.addColorStop(0, "#363f48");
  base.addColorStop(0.12, "#606c76");
  base.addColorStop(0.28, "#74808a");
  base.addColorStop(0.68, "#69767e");
  base.addColorStop(0.91, "#5f6d77");
  base.addColorStop(1, "#363f48");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = "rgba(205,219,226,0.24)";
  ctx.fillRect(9, 0, 2, 256);
  ctx.fillStyle = "rgba(23,31,38,0.35)";
  ctx.fillRect(117, 0, 4, 256);
  let seed = 94177;
  for (let i = 0; i < 1400; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    ctx.fillStyle = seed & 128 ? "rgba(210,218,218,0.065)" : "rgba(25,30,35,0.085)";
    ctx.fillRect(seed % 128, (seed >>> 8) % 256, 1 + ((seed >>> 19) & 1), 1 + (seed >>> 30));
  }
  ctx.fillStyle = "rgba(18,26,30,0.38)";
  ctx.fillRect(0, 127, 128, 3);
  ctx.fillStyle = "rgba(182,197,207,0.19)";
  ctx.fillRect(0, 131, 128, 2);
  for (const x of [15, 112]) {
    for (const y of [32, 124, 222]) {
      ctx.fillStyle = "#38444c";
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#788791";
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.name = "stadium-formed-steel";
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
