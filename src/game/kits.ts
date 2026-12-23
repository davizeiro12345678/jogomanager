import * as THREE from "three";
import { kitStyleFor } from "./customStyle";
import { REAL_KITS } from "./real-kits";

export type KitPattern =
  | "solid"
  | "stripes"
  | "hoops"
  | "sash"
  | "halves"
  | "checks"
  | "band"
  | "sleeves"
  | "gradient"
  | "pin"
  | "quarters"
  | "chevron"
  | "diagonal"
  | "shadow"
  | "argyle"
  | "mesh";

export interface Kit {
  base: string;
  detail: string;
  pattern: KitPattern;
  shorts: string;
  socks: string;
}

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const PATTERNS: KitPattern[] = [
  "solid",
  "stripes",
  "hoops",
  "sash",
  "halves",
  "checks",
  "band",
  "sleeves",
  "gradient",
  "pin",
  "quarters",
  "chevron",
  "diagonal",
  "shadow",
  "argyle",
  "mesh",
];

function shade(hex: string, f: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return `#${c.getHexString()}`;
}

function luminance(hex: string): number {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

/** Shorts/meias coerentes: padrão do futebol real conforme luminância. */
function shortsAndSocks(base: string, detail: string, seed: string) {
  const h = hash(seed);
  const pick = h % 3;
  const dark = luminance(base) < 0.18;
  const shorts = pick === 0 ? detail : pick === 1 ? base : dark ? "#f2f2f2" : "#16181c";
  const socks = pick === 2 ? detail : shade(base, 0.75);
  return { shorts, socks };
}

export function kitFor(clubId: string, primary: string, secondary: string, away = false): Kit {
  const custom = kitStyleFor(clubId) ?? REAL_KITS[clubId];
  if (custom) {
    const base = away ? custom.awayBase : custom.base;
    const detail = away ? custom.awayDetail : custom.detail;
    return {
      base,
      detail,
      pattern: custom.pattern,
      shorts: away ? detail : custom.shorts,
      socks: away ? base : custom.socks,
    };
  }
  const p = PATTERNS[hash(clubId) % PATTERNS.length]!;
  const [base, detail] = away ? [secondary, primary] : [primary, secondary];
  const { shorts, socks } = shortsAndSocks(base, detail, `${clubId}-ss`);
  return { base, detail, pattern: p, shorts, socks };
}

/** Uniforme de goleiro: cores vibrantes determinísticas. */
export function gkKitFor(clubId: string): Kit {
  const gkColors = ["#2ee66b", "#f2e02e", "#ff7a1a", "#b026ff", "#19d3e6", "#ff3d7f"];
  const base = gkColors[hash(clubId + "-gk") % gkColors.length]!;
  return {
    base,
    detail: "#101418",
    pattern: hash(clubId + "-gkp") % 2 === 0 ? "band" : "sleeves",
    shorts: "#101418",
    socks: shade(base, 0.8),
  };
}

function toRgb(hex: string) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b] as const;
}

/** Distância perceptual simples entre duas cores (0..1). */
export function colorClash(a: string, b: string) {
  const [r1, g1, b1] = toRgb(a);
  const [r2, g2, b2] = toRgb(b);
  const d = Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2) / Math.sqrt(3);
  return d < 0.28;
}

const cache = new Map<string, THREE.CanvasTexture>();
const kitBytes = new Map<string, number>();
const users = new WeakMap<THREE.CanvasTexture, number>();
const MB = 1024 * 1024;
const DEFAULT_CACHE_LIMIT = 16 * MB;

function touchCachedKit(key: string, texture: THREE.CanvasTexture) {
  cache.delete(key);
  cache.set(key, texture);
}

/**
 * A live rig keeps its atlas protected during LRU trimming. Once it leaves the
 * scene, its texture becomes eligible for disposal on the next memory pass.
 */
export function retainKitTexture(texture: THREE.CanvasTexture | null): () => void {
  if (!texture) return () => undefined;
  users.set(texture, (users.get(texture) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users.set(texture, Math.max(0, (users.get(texture) ?? 1) - 1));
    trimKitTextureCache();
  };
}

/** Releases least-recently-used atlases that are no longer attached to a rig. */
export function trimKitTextureCache(limitBytes = DEFAULT_CACHE_LIMIT): number {
  let bytes = 0;
  for (const value of kitBytes.values()) bytes += value;
  let removed = 0;
  for (const [key, texture] of cache) {
    if (bytes <= limitBytes) break;
    if ((users.get(texture) ?? 0) > 0) continue;
    const size = kitBytes.get(key) ?? 0;
    cache.delete(key);
    kitBytes.delete(key);
    texture.dispose();
    bytes -= size;
    removed += 1;
  }
  return removed;
}

/** Ruído fino de tecido — tira o aspecto de plástico liso. */
function fabricNoise(ctx: CanvasRenderingContext2D, size: number, seed: number) {
  let s = seed || 1;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  ctx.save();
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < size * 6; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.5 ? "#ffffff" : "#000000";
    ctx.fillRect(x, y, 1.5, 1.5);
  }
  ctx.restore();
}

/** Formed stretch panels and lockstitch on the existing atlas. Keep high
 * frequency structure local to the hero kit so TV numbers stay legible. */
function shirtConstruction(ctx: CanvasRenderingContext2D, size: number, hero: boolean) {
  ctx.save();
  ctx.scale(size, size);
  for (const sign of [-1, 1]) {
    const edge = sign < 0 ? 0 : 1;
    const fold = ctx.createLinearGradient(edge, 0, edge - sign * 0.22, 0);
    fold.addColorStop(0, "rgba(13,19,26,0.20)");
    fold.addColorStop(0.45, "rgba(255,255,255,0.055)");
    fold.addColorStop(1, "rgba(13,19,26,0)");
    ctx.fillStyle = fold;
    ctx.fillRect(sign < 0 ? 0 : 0.78, 0.14, 0.22, 0.82);
    const seam = (offset: number) => {
      const x = edge - sign * (0.1 + offset);
      ctx.beginPath();
      ctx.moveTo(x - sign * 0.055, 0.12);
      ctx.bezierCurveTo(x + sign * 0.1, 0.34, x - sign * 0.055, 0.61, x, 0.925);
      ctx.stroke();
    };
    ctx.lineWidth = 0.01;
    ctx.strokeStyle = "rgba(5,9,14,0.22)";
    seam(0);
    if (hero) {
      ctx.lineWidth = 0.003;
      ctx.strokeStyle = "rgba(245,246,240,0.40)";
      ctx.setLineDash([0.008, 0.005]);
      seam(0.012);
      ctx.setLineDash([]);
    }
  }
  ctx.fillStyle = "rgba(5,10,15,0.26)";
  ctx.fillRect(0, 0.916, 1, 0.013);
  ctx.fillStyle = "rgba(247,247,239,0.20)";
  ctx.fillRect(0, 0.907, 1, 0.005);
  // Air mesh openings exist only under the arm panels, not over the badges.
  if (hero) {
    for (const sign of [-1, 1]) {
      for (let y = 0; y < 34; y++) {
        for (let x = 0; x < 8; x++) {
          const u = 0.033 + x * 0.014 + (y % 2) * 0.006;
          const v = 0.27 + y * 0.015;
          ctx.fillStyle = "rgba(10,15,20,0.24)";
          ctx.fillRect(sign < 0 ? u : 1 - u, v, 0.005, 0.006);
          ctx.fillStyle = "rgba(248,245,228,0.12)";
          ctx.fillRect(sign < 0 ? u : 1 - u, v + 0.0055, 0.005, 0.002);
        }
      }
    }
  }
  ctx.restore();
}

/** Brasão bordado do clube: escudo com relevo, faixa diagonal e estrela. */
function drawCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, kit: Kit) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = "rgba(0,0,0,0.42)";
  ctx.shadowBlur = r * 0.28;
  ctx.shadowOffsetY = r * 0.12;
  ctx.beginPath();
  ctx.moveTo(-r, -r * 1.05);
  ctx.lineTo(r, -r * 1.05);
  ctx.lineTo(r, r * 0.35);
  ctx.quadraticCurveTo(r, r * 1.15, 0, r * 1.35);
  ctx.quadraticCurveTo(-r, r * 1.15, -r, r * 0.35);
  ctx.closePath();
  ctx.fillStyle = shade(kit.detail, 0.9);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = r * 0.2;
  ctx.strokeStyle = "rgba(0,0,0,0.62)";
  ctx.stroke();
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = "rgba(255,246,214,0.48)";
  ctx.stroke();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = kit.base;
  ctx.beginPath();
  ctx.moveTo(-r * 1.2, r * 0.2);
  ctx.lineTo(r * 1.2, -r * 0.6);
  ctx.lineTo(r * 1.2, r * 0.1);
  ctx.lineTo(-r * 1.2, r * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // estrela central
  ctx.fillStyle = luminance(kit.detail) > 0.5 ? "#1b1f24" : "#f4d152";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r * 0.42 : r * 0.18;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad - r * 0.15;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Nível de detalhe da camisa. `hero` (512², com nome e patrocínio) é para o
 * atleta perto da câmera; `squad` (128², só número e padrão) é para quem está
 * longe, onde nome e brasão não são legíveis de qualquer forma — e 22 camisas
 * em 512² custam ~23 MB de VRAM contra ~1,4 MB em 128².
 */
export type KitDetail = "hero" | "squad";

/** bytes aproximados por textura, para o relatório de orçamento de textura. */

export function kitTexture(
  kit: Kit,
  number: number,
  name?: string,
  detail: KitDetail = "hero",
  /** Colour of the fabric for a club colour. Numbers and letters keep choosing
   * their ink from the club colour itself, or yellow shirts would turn theirs
   * white and unreadable. */
  cloth: (color: string) => string = (color) => color,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const key = `${detail}|${kit.base}|${kit.detail}|${kit.pattern}|${number}|${detail === "hero" ? (name ?? "") : ""}`;
  const hit = cache.get(key);
  if (hit) {
    touchCachedKit(key, hit);
    return hit;
  }

  const size = detail === "hero" ? 1024 : 256;
  const s = size / 256; // fator sobre o desenho original
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const dye = { base: cloth(kit.base), detail: cloth(kit.detail) };
  ctx.fillStyle = dye.base;
  ctx.fillRect(0, 0, size, size);

  switch (kit.pattern) {
    case "stripes":
      ctx.fillStyle = dye.detail;
      for (let i = 0; i < 8; i++) ctx.fillRect((i * 32 + 8) * s, 0, 16 * s, size);
      break;
    case "pin":
      ctx.fillStyle = dye.detail;
      for (let i = 0; i < 16; i++) ctx.fillRect((i * 16 + 6) * s, 0, 3 * s, size);
      break;
    case "hoops":
      ctx.fillStyle = dye.detail;
      for (let i = 0; i < 6; i++) ctx.fillRect(0, (i * 42 + 10) * s, size, 20 * s);
      break;
    case "sash":
      ctx.fillStyle = dye.detail;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, size * 0.35);
      ctx.lineTo(size * 0.65, 0);
      ctx.lineTo(size, size * 0.2);
      ctx.lineTo(size * 0.35, size);
      ctx.lineTo(0, size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      break;
    case "halves":
      ctx.fillStyle = dye.detail;
      ctx.fillRect(size / 2, 0, size / 2, size);
      break;
    case "checks":
      ctx.fillStyle = dye.detail;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++)
          if ((x + y) % 2 === 0) ctx.fillRect(x * 32 * s, y * 32 * s, 32 * s, 32 * s);
      break;
    case "band":
      ctx.fillStyle = dye.detail;
      ctx.fillRect(0, size * 0.28, size, 44 * s);
      ctx.fillRect(0, size * 0.28 - 8 * s, size, 4 * s);
      ctx.fillRect(0, size * 0.28 + 48 * s, size, 4 * s);
      break;
    case "sleeves":
      ctx.fillStyle = dye.detail;
      ctx.fillRect(0, 0, 40 * s, size);
      ctx.fillRect(size - 40 * s, 0, 40 * s, size);
      break;
    case "gradient": {
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, dye.base);
      grad.addColorStop(1, dye.detail);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      break;
    }
    case "quarters":
      ctx.fillStyle = dye.detail;
      ctx.fillRect(size / 2, 0, size / 2, size / 2);
      ctx.fillRect(0, size / 2, size / 2, size / 2);
      break;
    case "chevron": {
      ctx.fillStyle = dye.detail;
      for (let i = 0; i < 5; i++) {
        const y = size * 0.18 + i * 46 * s;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size / 2, y + 26 * s);
        ctx.lineTo(size, y);
        ctx.lineTo(size, y + 14 * s);
        ctx.lineTo(size / 2, y + 40 * s);
        ctx.lineTo(0, y + 14 * s);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "diagonal":
      ctx.save();
      ctx.fillStyle = dye.detail;
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI / 5);
      for (let i = -10; i < 10; i++) ctx.fillRect(i * 34 * s, -size, 17 * s, size * 2);
      ctx.restore();
      break;
    case "shadow":
      // listras "sombra": mesmo tom do corpo, só um degrau mais escuro
      ctx.fillStyle = shade(dye.base, 0.82);
      for (let i = 0; i < 10; i++) ctx.fillRect((i * 26 + 6) * s, 0, 13 * s, size);
      break;
    case "argyle": {
      ctx.fillStyle = dye.detail;
      const step = 64 * s;
      for (let y = 0; y < size + step; y += step) {
        for (let x = 0; x < size + step; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, y - step / 2);
          ctx.lineTo(x + step / 2, y);
          ctx.lineTo(x, y + step / 2);
          ctx.lineTo(x - step / 2, y);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }
    case "mesh": {
      // malha de goleiro: furos finos deixando o tom escuro aparecer
      ctx.fillStyle = shade(dye.base, 0.7);
      for (let y = 0; y < size; y += 10 * s)
        for (let x = 0; x < size; x += 10 * s) ctx.fillRect(x, y, 4 * s, 4 * s);
      ctx.fillStyle = dye.detail;
      ctx.fillRect(0, size * 0.42, size, 10 * s);
      break;
    }
    default:
      break;
  }

  // gola + vivos nos punhos
  ctx.fillStyle = dye.detail;
  ctx.fillRect(0, 0, size, 9 * s);
  ctx.fillStyle = shade(dye.detail, 0.75);
  ctx.fillRect(0, 9 * s, size, 2 * s);
  ctx.fillStyle = dye.detail;
  ctx.fillRect(0, size - 10 * s, size, 10 * s);
  ctx.fillRect(0, size * 0.5 - 2 * s, 8 * s, size * 0.5);
  ctx.fillRect(size - 8 * s, size * 0.5 - 2 * s, 8 * s, size * 0.5);

  fabricNoise(ctx, size, hash(kit.base + kit.pattern));
  shirtConstruction(ctx, size, detail === "hero");

  // luz de cima e sombra de baixo (volume do torso)
  const topLight = ctx.createLinearGradient(0, 0, 0, size * 0.4);
  topLight.addColorStop(0, "rgba(255,255,255,0.14)");
  topLight.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = topLight;
  ctx.fillRect(0, 0, size, size * 0.4);

  const shadeGrad = ctx.createLinearGradient(0, size * 0.55, 0, size);
  shadeGrad.addColorStop(0, "rgba(0,0,0,0)");
  shadeGrad.addColorStop(1, "rgba(0,0,0,0.24)");
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, size, size);

  // Front and back occupy separate halves of one atlas. A single drawing
  // previously put both the sponsor and the back number on every surface.
  const fabric = document.createElement("canvas");
  fabric.width = size;
  fabric.height = size;
  fabric.getContext("2d")?.drawImage(canvas, 0, 0);
  ctx.drawImage(fabric, 0, 0, size, size, 0, 0, size * 0.5, size);
  ctx.drawImage(fabric, 0, 0, size, size, size * 0.5, 0, size * 0.5, size);
  // Piping and side ventilation on both halves. Keep lettering above the fabric.
  ctx.save();
  ctx.scale(size, size);
  for (const mid of [0.25, 0.75]) {
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mid + 0.098 * sign, 0.01);
      ctx.bezierCurveTo(
        mid + 0.114 * sign,
        0.12,
        mid + 0.184 * sign,
        0.14,
        mid + 0.203 * sign,
        0.32,
      );
      ctx.lineTo(mid + 0.185 * sign, 0.96);
      ctx.strokeStyle = "rgba(4,9,17,0.33)";
      ctx.lineWidth = 0.016;
      ctx.stroke();
      ctx.strokeStyle = dye.detail;
      ctx.lineWidth = 0.006;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(mid + sign * 0.09, 0.055);
      ctx.lineTo(mid + sign * 0.175, 0.112);
      ctx.strokeStyle = "rgba(253,249,224,0.69)";
      ctx.lineWidth = 0.011;
      ctx.stroke();
    }
  }
  ctx.restore();
  drawCrest(ctx, size * 0.14, size * 0.25, size * 0.046, kit);

  // Subtle geometric kit-maker emblem on right chest & authenticity jock-tag at lower hem.
  const chestInk = luminance(kit.base) > 0.5 ? "rgba(16,20,24,0.88)" : "rgba(255,255,255,0.92)";
  if (detail === "hero") {
    ctx.save();
    ctx.translate(size * 0.355, size * 0.252);
    ctx.fillStyle = chestInk;
    ctx.beginPath();
    ctx.moveTo(-size * 0.022, size * 0.008);
    ctx.lineTo(0, -size * 0.015);
    ctx.lineTo(size * 0.024, size * 0.008);
    ctx.lineTo(size * 0.012, size * 0.008);
    ctx.lineTo(0, -size * 0.004);
    ctx.lineTo(-size * 0.01, size * 0.008);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Authenticity woven jock-tag near lower-right hem.
    ctx.save();
    ctx.fillStyle = "rgba(14,18,24,0.68)";
    ctx.fillRect(size * 0.355, size * 0.875, size * 0.042, size * 0.019);
    ctx.strokeStyle = "rgba(240,218,142,0.55)";
    ctx.lineWidth = 0.9 * s;
    ctx.strokeRect(size * 0.355, size * 0.875, size * 0.042, size * 0.019);
    ctx.fillStyle = "rgba(240,218,142,0.8)";
    ctx.fillRect(size * 0.362, size * 0.882, size * 0.028, size * 0.004);
    ctx.restore();
  }

  // patrocínio no peito
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${11.5 * s}px "Space Grotesk", system-ui, sans-serif`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.6 * s;
  ctx.strokeStyle = luminance(kit.base) > 0.5 ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.45)";
  ctx.fillStyle = chestInk;
  ctx.strokeText("MANAGER 3D", size * 0.25, size * 0.47, size * 0.31);
  ctx.fillText("MANAGER 3D", size * 0.25, size * 0.47, size * 0.31);
  ctx.restore();

  const ink = luminance(kit.base) > 0.5 ? "#101418" : "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // sobrenome nas costas (ilegível na versão reduzida: fora)
  if (name && detail === "hero") {
    const short = name.split(" ").pop()!.toUpperCase().slice(0, 12);
    ctx.save();
    ctx.font = `800 ${17 * s}px "Space Grotesk", system-ui, sans-serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.4 * s;
    ctx.strokeStyle = "rgba(0,0,0,0.65)";
    ctx.fillStyle = ink;
    ctx.strokeText(short, size * 0.75, size * 0.25, size * 0.31);
    ctx.fillText(short, size * 0.75, size * 0.25, size * 0.31);
    ctx.restore();
  }

  // número nas costas
  ctx.save();
  ctx.font = `900 ${74 * s}px "Space Grotesk", system-ui, sans-serif`;
  ctx.lineJoin = "round";
  ctx.lineWidth = 3.4 * s;
  ctx.strokeStyle = ink === "#ffffff" ? "rgba(0,0,0,0.68)" : "rgba(255,255,255,0.6)";
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = 2.5 * s;
  ctx.shadowOffsetY = 1.5 * s;
  ctx.fillStyle = ink;
  ctx.strokeText(String(number), size * 0.75, size * 0.55, size * 0.3);
  ctx.fillText(String(number), size * 0.75, size * 0.55, size * 0.3);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = detail === "hero" ? 8 : 2;
  tex.generateMipmaps = true;
  cache.set(key, tex);
  kitBytes.set(key, size * size * 4);
  return tex;
}

/** Relatório de memória gasta com camisa (soma das texturas vivas no cache). */
export function kitTextureStats(): { entries: number; bytes: number; heroBytes: number } {
  let bytes = 0;
  let heroBytes = 0;
  for (const [key, value] of kitBytes) {
    bytes += value;
    if (key.startsWith("hero|")) heroBytes += value;
  }
  return { entries: kitBytes.size, bytes, heroBytes };
}

export const SKIN_TONES = ["#8d5524", "#c68642", "#e0ac69", "#f1c27d", "#6b4226", "#a9714b"];
export const HAIR_COLORS = ["#14100c", "#20160f", "#3a2410", "#6b4423", "#0d0d0d", "#c8a24a"];

export function skinFor(id: string) {
  return SKIN_TONES[hash(id) % SKIN_TONES.length]!;
}

export function hairFor(id: string) {
  return HAIR_COLORS[hash(id + "-hair") % HAIR_COLORS.length]!;
}
