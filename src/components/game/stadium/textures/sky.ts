import * as THREE from "three";
import { matchLighting } from "@/game/match-lighting";
import { OwnedTextureCache } from "@/game/owned-texture-cache";

/**
 * Céu do estádio: degradê por horário + nuvens desenhadas com blobs suaves,
 * estrelas à noite e um brilho de sol/lua. Cada horário é gerado uma vez e
 * fica em cache — nada é redesenhado por quadro.
 */

export type SkyTime = "dia" | "entardecer" | "noite";

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const STOPS: Record<SkyTime, [string, string, string]> = {
  dia: ["#2f78c8", "#8cc0ea", "#dcefff"],
  entardecer: ["#1b2a49", "#7a5570", "#ffb277"],
  noite: ["#01030a", "#070d1a", "#152238"],
};

const OVERCAST_STOPS: typeof STOPS = {
  dia: ["#596a77", "#8f9ca3", "#c4cdce"],
  entardecer: ["#3d4654", "#666b77", "#a09c9f"],
  noite: ["#07111b", "#101d2a", "#283646"],
};

type CloudAppearance = { light: string; dark: string; alpha: number; count: number };
const CLOUD: Record<SkyTime, CloudAppearance> = {
  dia: { light: "rgba(255,255,255,0.95)", dark: "rgba(176,192,210,0.85)", alpha: 0.9, count: 26 },
  entardecer: {
    light: "rgba(255,214,186,0.92)",
    dark: "rgba(112,86,104,0.8)",
    alpha: 0.85,
    count: 22,
  },
  noite: { light: "rgba(120,134,158,0.5)", dark: "rgba(20,28,44,0.7)", alpha: 0.5, count: 16 },
};
const OVERCAST_CLOUD: typeof CLOUD = {
  dia: { light: "#b9c4c7", dark: "#556571", alpha: 0.76, count: 29 },
  entardecer: { light: "#a4a2ad", dark: "#4b505f", alpha: 0.7, count: 26 },
  noite: { light: "#435464", dark: "#152331", alpha: 0.65, count: 22 },
};

/** Um cúmulo: vários círculos sobrepostos com base achatada e topo iluminado. */
function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rand: () => number,
  { light, dark, alpha }: CloudAppearance,
  high: boolean,
) {
  const puffs = 7 + Math.floor(rand() * 7);
  const spread = high ? 1.55 : 1;
  const rise = high ? 0.5 : 1;
  let left = Infinity;
  let right = -Infinity;
  ctx.save();
  ctx.globalAlpha = alpha * (0.6 + rand() * 0.4) * (high ? 0.42 : 1);
  // Soft edges: hard-edged circles read as giant lens bokeh instead of clouds.

  // base sombreada
  ctx.fillStyle = dark;
  for (let i = 0; i < puffs; i++) {
    const px = x + (i - puffs / 2) * scale * 0.5 * spread + rand() * scale * 0.3;
    const py = y + rand() * scale * 0.18 * rise;
    const r = scale * (0.32 + rand() * 0.4);
    puff(ctx, px, py, r, ctx.fillStyle as string);
    left = Math.min(left, px - r);
    right = Math.max(right, px + r);
  }
  // topo iluminado
  ctx.fillStyle = light;
  for (let i = 0; i < puffs; i++) {
    const px = x + (i - puffs / 2) * scale * 0.48 * spread + rand() * scale * 0.25;
    const crown = Math.sin(((i + 0.5) * Math.PI) / puffs);
    const py = y - scale * (0.07 + crown * 0.3 + rand() * 0.2) * rise;
    const r = scale * (0.24 + crown * 0.22 + rand() * 0.25);
    puff(ctx, px, py, r, ctx.fillStyle as string);
    left = Math.min(left, px - r);
    right = Math.max(right, px + r);
  }
  ctx.restore();
  return { left, right };
}

/** Radial-gradient puff: soft edges on every browser (ctx.filter is missing on Safari). */
function puff(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.55, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalAlpha *= 0.85;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function build(time: SkyTime, overcast: boolean, w = 1024, h = 512) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const clearSeed = time === "dia" ? 0x51a1 : time === "entardecer" ? 0x51a2 : 0x51a3;
  const rand = rng(overcast ? clearSeed ^ 0xe4bf92 : clearSeed);

  const [top, mid, low] = (overcast ? OVERCAST_STOPS : STOPS)[time];
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(0.32, mid);
  g.addColorStop(0.5, low);
  g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // estrelas (mais visíveis à noite, algumas no entardecer)
  const stars = overcast ? 0 : time === "noite" ? 900 : time === "entardecer" ? 160 : 0;
  for (let i = 0; i < stars; i++) {
    const y = rand() * h * 0.46;
    const a = (0.25 + rand() * 0.75) * (1 - y / (h * 0.7));
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    const r = (rand() > 0.96 ? 1.8 : 0.9) * (h / 1024);
    ctx.beginPath();
    ctx.arc(rand() * w, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // sol / lua com halo
  if (!overcast) {
    // Mirrored SphereGeometry: its inside-facing U increases from world +X
    // toward +Z, and canvas Y=0 starts at +Y. Bake the glow where the actual
    // directional light comes from so sky, highlights and shadows agree.
    const [x, y, z] = matchLighting(time, "seco", false).keyPosition;
    const azimuth = Math.atan2(z, x) / (2 * Math.PI);
    const sx = ((azimuth + 1) % 1) * w;
    const sy = (Math.atan2(Math.hypot(x, z), y) / Math.PI) * h;
    const radius = h * (time === "noite" ? 0.135 : time === "dia" ? 0.21 : 0.265);
    const paintHalo = (cx: number) => {
      const halo = ctx.createRadialGradient(cx, sy, 0, cx, sy, radius);
      if (time === "dia") {
        halo.addColorStop(0, "rgba(255,252,235,0.95)");
        halo.addColorStop(0.12, "rgba(255,248,214,0.5)");
      } else if (time === "entardecer") {
        halo.addColorStop(0, "rgba(255,197,128,0.98)");
        halo.addColorStop(0.14, "rgba(255,150,90,0.5)");
      } else {
        halo.addColorStop(0, "rgba(226,232,244,0.85)");
        halo.addColorStop(0.1, "rgba(160,180,214,0.28)");
      }
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.fillRect(cx - radius, sy - radius, 2 * radius, 2 * radius);
    };
    paintHalo(sx);
    if (sx - radius < 0) paintHalo(sx + w);
    if (sx + radius > w) paintHalo(sx - w);
  }

  // camadas de nuvens: altas e finas no topo, cúmulos perto do horizonte
  const style = (overcast ? OVERCAST_CLOUD : CLOUD)[time];
  for (let i = 0; i < style.count; i++) {
    const x = rand() * w;
    const high = i % (overcast ? 5 : 3) === 0;
    const y = h * (high ? 0.1 + rand() * 0.15 : 0.28 + rand() * 0.22);
    const scale = h * (high ? 0.024 + rand() * 0.043 : 0.042 + rand() * 0.09);
    // Each tile-wrap copy must reuse the exact puff positions, shading and
    // opacity. Reusing the advancing atlas RNG redraws a different cloud at
    // the other edge, revealing a hard panoramic seam when the dome rotates.
    const cloudSeed = Math.floor(rand() * 4294967296);
    const bounds = drawCloud(ctx, x, y, scale, rng(cloudSeed), style, high);
    if (bounds.left < 0) drawCloud(ctx, x + w, y, scale, rng(cloudSeed), style, high);
    if (bounds.right > w) drawCloud(ctx, x - w, y, scale, rng(cloudSeed), style, high);
  }

  // névoa no horizonte
  const haze = ctx.createLinearGradient(0, h * 0.39, 0, h);
  haze.addColorStop(0, "rgba(0,0,0,0)");
  haze.addColorStop(
    1,
    time === "noite"
      ? "rgba(12,18,30,0.85)"
      : overcast
        ? "rgba(180,191,194,0.5)"
        : "rgba(226,236,246,0.55)",
  );
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.39, w, h * 0.61);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 1;
  return tex;
}

const cache = new OwnedTextureCache<string>(3);

export function skyTexture(time: SkyTime, overcast = false) {
  if (typeof document === "undefined") return null;
  return cache.get(`${time}:${overcast}`, () => build(time, overcast));
}

export function retainSkyTexture(texture: THREE.Texture | null) {
  return cache.retain(texture);
}
