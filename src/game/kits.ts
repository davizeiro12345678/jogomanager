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
  /** Costume trousers share the shorts' surface but not their side stripe. */
  plainShorts?: boolean;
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

/** Radius of the chest, in millimetres, that a print is wrapped round. */
const CHEST = 118;
/** Height of the shirt that the atlas covers, in millimetres. */
const DROP = 463;

type Art = (ctx: CanvasRenderingContext2D) => void;

/**
 * Drawn flat in millimetres round its own centre, then wrapped round the chest: the
 * atlas follows the angle, so letters painted straight on it came out squat in the
 * middle and pinched at the ends. The print is also left slightly transparent,
 * which the cloth reads as "sewn on top" (`CLOTH_RELIEF`).
 */
function applique(
  ctx: CanvasRenderingContext2D,
  size: number,
  middle: number,
  [x, y, w, h]: readonly [number, number, number, number],
  art: Art,
) {
  const flat = document.createElement("canvas");
  const scale = size / 400;
  flat.width = Math.ceil(w * scale);
  flat.height = Math.ceil(h * scale);
  const pen = flat.getContext("2d");
  if (!pen) return;
  pen.scale(scale, scale);
  pen.translate(w / 2, h / 2);
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.lineJoin = "round";
  art(pen);
  const slices = 32;
  const at = (slice: number) =>
    Math.round(
      size * (middle + Math.atan((x - w / 2 + (w * slice) / slices) / CHEST) / (Math.PI * 2)),
    );
  for (const pass of ["source-over", "destination-out"] as const) {
    ctx.globalCompositeOperation = pass;
    ctx.globalAlpha = pass === "source-over" ? 1 : 0.2;
    for (let i = 0; i < slices; i++)
      ctx.drawImage(
        flat,
        (i * flat.width) / slices,
        0,
        flat.width / slices,
        flat.height,
        at(i),
        (size * (y - h / 2)) / DROP,
        at(i + 1) - at(i),
        (size * h) / DROP,
      );
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

/** Seams, side panels and piping, in atlas units, on the front and on the back. */
function shirtConstruction(ctx: CanvasRenderingContext2D, size: number, piping: string) {
  ctx.save();
  ctx.scale(size, size);
  for (const flank of [0, 0.5, 1])
    for (const sign of [-1, 1]) {
      const edge = () => {
        ctx.beginPath();
        ctx.moveTo(flank, 0.26);
        ctx.bezierCurveTo(
          flank + sign * 0.085,
          0.42,
          flank + sign * 0.03,
          0.7,
          flank + sign * 0.062,
          1,
        );
      };
      // An open mesh under the arms, a shade deeper than the rest.
      edge();
      ctx.lineTo(flank, 1);
      ctx.fillStyle = "rgba(6,10,16,0.2)";
      ctx.fill();
      edge();
      ctx.strokeStyle = "rgba(4,8,14,0.5)";
      ctx.lineWidth = 0.009;
      ctx.stroke();
      ctx.strokeStyle = piping;
      ctx.lineWidth = 0.0045;
      ctx.stroke();
    }
  ctx.restore();
}

/** The club's badge, invented from its colours: an embroidered shield, 62 mm wide. */
const crestArt =
  (kit: Kit): Art =>
  (ctx) => {
    const shield = (r: number) => {
      ctx.beginPath();
      ctx.moveTo(-r, -r * 1.12);
      ctx.quadraticCurveTo(0, -r * 1.3, r, -r * 1.12);
      ctx.lineTo(r, r * 0.25);
      ctx.quadraticCurveTo(r * 0.95, r, 0, r * 1.36);
      ctx.quadraticCurveTo(-r * 0.95, r, -r, r * 0.25);
      ctx.closePath();
    };
    for (const [r, color] of [
      [31, "#12161c"],
      [29, "#ece2bd"],
      [25.5, kit.detail],
    ] as const) {
      shield(r);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.save();
    ctx.clip();
    ctx.fillStyle = kit.base;
    const cut = hash(kit.base + kit.detail) % 3;
    if (cut === 0) ctx.fillRect(0, -40, 40, 80);
    else if (cut === 1) for (const x of [-18, 0, 18]) ctx.fillRect(x - 4.5, -40, 9, 80);
    else {
      ctx.rotate(-0.5);
      ctx.fillRect(-50, -8, 100, 16);
      ctx.rotate(0.5);
    }
    // A dark chief carries the star on any pair of colours.
    ctx.fillStyle = "#12161c";
    ctx.fillRect(-30, -40, 60, 27);
    ctx.fillStyle = "#ece2bd";
    ctx.fillRect(-30, -13, 60, 2.4);
    ctx.restore();
    ctx.fillStyle = "#f4d152";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 ? 3.6 : 8.6;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r - 21);
    }
    ctx.closePath();
    ctx.fill();
  };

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
      for (let i = 0; i < 5; i++) ctx.fillRect((i * 51.2 + 12.8) * s, 0, 25.6 * s, size);
      break;
    case "pin":
      ctx.fillStyle = dye.detail;
      for (let i = 0; i < 16; i++) ctx.fillRect((i * 16 + 6) * s, 0, 3 * s, size);
      break;
    case "hoops":
      ctx.fillStyle = dye.detail;
      // The hem that hangs below reads the atlas back upwards, so a hoop is centred
      // on that edge; the first one stays clear of the yoke, plain as the sleeves.
      for (let i = 0; i < 6; i++) ctx.fillRect(0, (i * 42 + 36) * s, size, 20 * s);
      break;
    case "sash":
      ctx.fillStyle = dye.detail;
      ctx.beginPath();
      ctx.moveTo(size * 0.06, 0);
      ctx.lineTo(size * 0.36, 0);
      ctx.lineTo(size, size * 0.78);
      ctx.lineTo(size, size);
      ctx.lineTo(size * 0.87, size);
      ctx.closePath();
      ctx.fill();
      break;
    case "halves":
      ctx.fillStyle = dye.detail;
      ctx.fillRect(size / 2, 0, size / 2, size);
      break;
    case "checks":
      ctx.fillStyle = dye.detail;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++)
          if ((x + y) % 2 === 0) ctx.fillRect(x * 32 * s, (y * 32 + 16) * s, 32 * s, 32 * s);
      break;
    case "band":
      ctx.fillStyle = dye.detail;
      // Behind the sponsor.
      ctx.fillRect(0, 98 * s, size, 44 * s);
      ctx.fillRect(0, 89 * s, size, 4 * s);
      ctx.fillRect(0, 147 * s, size, 4 * s);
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

  // Tone on tone, as today's shirts are knitted: seen only where light rakes them.
  ctx.fillStyle = "rgba(0,0,0,0.045)";
  for (let i = -8; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 32 * s, 0);
    ctx.lineTo((i * 32 + 13) * s, 0);
    ctx.lineTo((i * 32 + 141) * s, size);
    ctx.lineTo((i * 32 + 128) * s, size);
    ctx.fill();
  }
  // Under the ribbed collar.
  ctx.fillStyle = dye.detail;
  ctx.fillRect(0, 0, size, 6 * s);

  // Front and back occupy separate halves of one atlas. A single drawing
  // previously put both the sponsor and the back number on every surface.
  const fabric = document.createElement("canvas");
  fabric.width = size;
  fabric.height = size;
  fabric.getContext("2d")?.drawImage(canvas, 0, 0);
  ctx.drawImage(fabric, 0, 0, size, size, 0, 0, size * 0.5, size);
  ctx.drawImage(fabric, 0, 0, size, size, size * 0.5, 0, size * 0.5, size);
  shirtConstruction(ctx, size, dye.detail);

  // On a striped shirt the letters keep a border of the plain cloth.
  const inks = (club: string, dyed: string) =>
    luminance(club) > 0.5
      ? (["#101418", dyed] as const)
      : (["#ffffff", shade(dyed, 0.42)] as const);
  const own = inks(kit.base, dye.base);
  const lettering =
    (
      text: string,
      height: number,
      width: number,
      weight: number,
      [ink, border]: readonly [string, string],
    ): Art =>
    (pen) => {
      pen.font = `${weight} ${height}px "Space Grotesk", system-ui, sans-serif`;
      pen.lineWidth = height * 0.15;
      pen.strokeStyle = border;
      pen.strokeText(text, 0, 0, width);
      pen.fillStyle = ink;
      pen.fillText(text, 0, 0, width);
    };
  if (detail === "hero") {
    // The heart is on the right for whoever looks at the shirt; the maker's own
    // chevron sits across from it.
    applique(ctx, size, 0.25, [66, 128, 64, 82], crestArt(kit));
    applique(ctx, size, 0.25, [-66, 118, 46, 26], (pen) => {
      pen.beginPath();
      pen.moveTo(-16, 6);
      pen.lineTo(0, -5);
      pen.lineTo(16, 6);
      for (const [width, color] of [
        [11, own[1]],
        [6, own[0]],
      ] as const) {
        pen.lineWidth = width;
        pen.strokeStyle = color;
        pen.stroke();
      }
    });
    applique(
      ctx,
      size,
      0.25,
      [0, 217, 270, 60],
      lettering(
        "MANAGER 3D",
        45,
        250,
        800,
        kit.pattern === "band" ? inks(kit.detail, dye.detail) : own,
      ),
    );
    const short = name?.split(" ").pop()!.toUpperCase().slice(0, 12);
    if (short) applique(ctx, size, 0.75, [0, 92, 270, 70], lettering(short, 52, 240, 800, own));
  }
  applique(ctx, size, 0.75, [0, 252, 270, 260], lettering(String(number), 245, 240, 900, own));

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
