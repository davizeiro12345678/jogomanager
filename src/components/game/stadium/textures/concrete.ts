import * as THREE from "three";
import { OwnedTextureCache } from "@/game/owned-texture-cache";
import { STADIUM_SEATS_PER_TILE, stadiumSeatPalette } from "@/game/stadium-seat-palette";

/**
 * Concreto do estádio: painéis com juntas, manchas de chuva escorrida,
 * poeira acumulada e pequenas falhas. Gerado uma vez por sessão.
 */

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

function make(size: number) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  return { c, ctx };
}

function buildAlbedo(size = 512) {
  const made = make(size);
  if (!made) return null;
  const { c, ctx } = made;
  const rand = rng(0xc0c0de);

  ctx.fillStyle = "#6a7178";
  ctx.fillRect(0, 0, size, size);

  // variação de placa
  for (let i = 0; i < 220; i++) {
    const r = size * (0.04 + rand() * 0.14);
    const x = rand() * size;
    const y = rand() * size;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rand() > 0.5;
    g.addColorStop(0, dark ? "rgba(30,36,42,0.14)" : "rgba(200,206,212,0.12)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // juntas dos painéis
  ctx.strokeStyle = "rgba(24,28,33,0.4)";
  ctx.lineWidth = 3;
  const cells = 4;
  for (let i = 1; i < cells; i++) {
    ctx.beginPath();
    ctx.moveTo((i * size) / cells, 0);
    ctx.lineTo((i * size) / cells, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, (i * size) / cells);
    ctx.lineTo(size, (i * size) / cells);
    ctx.stroke();
  }

  // escorrido de chuva
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.7;
    const len = size * (0.05 + rand() * 0.3);
    const g = ctx.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, "rgba(28,32,36,0.22)");
    g.addColorStop(1, "rgba(28,32,36,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, 1 + rand() * 5, len);
  }

  // poeira e chiado fino
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "0,0,0"},${0.02 + rand() * 0.05})`;
    ctx.fillRect(rand() * size, rand() * size, 1.4, 1.4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function buildRoughness(size = 256) {
  const made = make(size);
  if (!made) return null;
  const { c, ctx } = made;
  const rand = rng(0x5171);
  ctx.fillStyle = "#c8c8c8";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "60,60,60"},${0.05 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 3 + rand() * 26, 2 + rand() * 12, rand() * 3, 0, 7);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** One row of moulded plastic seats at physical scale. The old twelve-row
 * atlas was cropped on every riser, producing oversized dark bands. Real
 * aisle cutouts live in the geometry; this tile must not invent extra aisles.
 * Baked seat depth, hinges and tread shadows need no seat meshes or normals. */
function buildSeats(a: string, b: string) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const rand = rng(0x5ea75);
  const width = c.width / STADIUM_SEATS_PER_TILE;
  const inset = width / 64;
  const palette = stadiumSeatPalette(a, b);
  const tread = ctx.createLinearGradient(0, 0, 0, c.height);
  tread.addColorStop(0, "#31383d");
  tread.addColorStop(0.35, "#41484b");
  tread.addColorStop(1, "#242a2d");
  ctx.fillStyle = tread;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let seat = 0; seat < STADIUM_SEATS_PER_TILE; seat++) {
    const x = seat * width + 7 * inset;
    const w = width - 14 * inset;
    const color = palette[seat]!;
    // All colour variation is deterministic; club colours retain identity.
    ctx.fillStyle = "rgba(8,12,14,0.52)";
    ctx.fillRect(x - 3 * inset, 16, w + 6 * inset, 95);
    ctx.save();
    ctx.beginPath();
    // Taper the injection-moulded back toward its hinges. The old
    // rectangular mask made rows read as coloured tiles instead of chairs.
    ctx.moveTo(x + 4 * inset, 77);
    ctx.lineTo(x, 31);
    ctx.quadraticCurveTo(x - inset, 15, x + 13 * inset, 12);
    ctx.quadraticCurveTo(x + w / 2, 8, x + w - 13 * inset, 12);
    ctx.quadraticCurveTo(x + w + inset, 15, x + w, 31);
    ctx.lineTo(x + w - 4 * inset, 77);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(x - inset, 8, w + 2 * inset, 69);
    const shell = ctx.createLinearGradient(x, 0, x + w, 0);
    shell.addColorStop(0, "rgba(0,0,0,0.42)");
    shell.addColorStop(0.14, "rgba(255,255,255,0.24)");
    shell.addColorStop(0.31, "rgba(0,0,0,0.10)");
    shell.addColorStop(0.51, "rgba(255,255,255,0.09)");
    shell.addColorStop(0.74, "rgba(0,0,0,0.14)");
    shell.addColorStop(1, "rgba(0,0,0,0.39)");
    ctx.fillStyle = shell;
    ctx.fillRect(x - inset, 8, w + 2 * inset, 69);
    const fade = ctx.createLinearGradient(0, 10, 0, 77);
    fade.addColorStop(0, "rgba(255,255,255,0.28)");
    fade.addColorStop(0.19, "rgba(255,255,255,0)");
    fade.addColorStop(0.79, "rgba(0,0,0,0.13)");
    fade.addColorStop(1, "rgba(0,0,0,0.43)");
    ctx.fillStyle = fade;
    ctx.fillRect(x - inset, 8, w + 2 * inset, 69);
    ctx.fillStyle = `rgba(50,44,35,${0.025 + rand() * 0.07})`;
    ctx.fillRect(x, 12, w, 65);
    ctx.restore();
    // Two hinges and a folded seat pan, painted into the same opaque tile.
    ctx.fillStyle = "#24292b";
    ctx.fillRect(x + 3 * inset, 73, 5 * inset, 22);
    ctx.fillRect(x + w - 8 * inset, 73, 5 * inset, 22);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + 6 * inset, 80);
    ctx.lineTo(x + w - 6 * inset, 80);
    ctx.quadraticCurveTo(x + w - inset, 81, x + w - inset, 86);
    ctx.lineTo(x + w - 2 * inset, 91);
    ctx.quadraticCurveTo(x + w - 4 * inset, 96, x + w - 10 * inset, 96);
    ctx.lineTo(x + 10 * inset, 96);
    ctx.quadraticCurveTo(x + 4 * inset, 96, x + 2 * inset, 91);
    ctx.lineTo(x + inset, 86);
    ctx.quadraticCurveTo(x + inset, 81, x + 6 * inset, 80);
    ctx.closePath();
    ctx.fill();
    const lip = ctx.createLinearGradient(0, 81, 0, 95);
    lip.addColorStop(0, "rgba(255,255,255,0.24)");
    lip.addColorStop(0.26, "rgba(255,255,255,0)");
    lip.addColorStop(0.73, "rgba(0,0,0,0.08)");
    lip.addColorStop(1, "rgba(0,0,0,0.52)");
    ctx.fillStyle = lip;
    ctx.fill();
    ctx.fillStyle = "rgba(9,12,13,0.36)";
    ctx.fillRect(x + 5 * inset, 103, w - 10 * inset, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.name = "stadium-seat-row";
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

let _albedo: THREE.Texture | null | undefined;
let _rough: THREE.Texture | null | undefined;
const _seats = new OwnedTextureCache<string>(6);

export function concreteAlbedo() {
  if (_albedo === undefined) _albedo = buildAlbedo();
  return _albedo;
}

export function concreteRoughness() {
  if (_rough === undefined) _rough = buildRoughness();
  return _rough;
}

export function seatsTexture(a: string, b: string) {
  const key = `${a}|${b}`;
  return _seats.get(key, () => buildSeats(a, b));
}

/** Hold the reusable atlas while a mounted stand clones its UV transforms. */
export function retainSeatsTexture(texture: THREE.Texture | null): () => void {
  return _seats.retain(texture);
}
