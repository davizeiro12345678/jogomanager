// ============================================================================
//  fabric.ts
//  Texturas procedurais de superfície para os jogadores.
//
//  Geramos mapas de normal (relevo) e de rugosidade em canvas, uma única vez
//  por tipo, e reaproveitamos em todos os atletas em campo. Sem download, sem
//  arquivo, sem custo de rede — e o gramado ganha camisas com trama visível,
//  meião canelado e pele com poros em vez de plástico liso.
// ============================================================================

import * as THREE from "three";

const cache = new Map<string, THREE.Texture | null>();
let latexNormal: THREE.DataTexture | undefined;
let shortsNormal: THREE.DataTexture | undefined;
const garmentMaps = new Map<string, THREE.DataTexture>();

/** Shared linear-data maps distinguish twill shorts from knitted socks. */
export function garmentRoughness(kind: "shorts" | "socks"): THREE.DataTexture {
  const cached = garmentMaps.get(kind);
  if (cached) return cached;
  const size = 64,
    tau = (Math.PI * 2) / size;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const thread =
        kind === "shorts"
          ? Math.sin((x + y) * tau * 13) * 9 + Math.cos(y * tau * 21) * 4
          : Math.cos(x * tau * 8) * 12 + Math.sin(y * tau * 16) * 3;
      const value = Math.round(234 + thread),
        i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = 255;
    }
  const texture = new THREE.DataTexture(data, size, size);
  texture.name = `athlete-${kind}-roughness`;
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(kind === "shorts" ? 2 : 4, kind === "shorts" ? 2 : 8);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  garmentMaps.set(kind, texture);
  return texture;
}

/** Fine twill and a stitched panel seam, shared by every fallback uniform.
 * Periodic derivatives keep repeating normals seamless at the texture edges. */
export function shortsPanelNormal(): THREE.DataTexture {
  if (shortsNormal) return shortsNormal;
  const size = 64,
    tau = (Math.PI * 2) / size;
  const data = new Uint8Array(size * size * 4);
  const height = (x: number, y: number) => {
    const panel = Math.pow(0.5 + 0.5 * Math.cos(x * tau), 28);
    const stitch = Math.pow(0.5 + 0.5 * Math.cos(y * tau * 8), 4);
    return (
      Math.sin((x + y) * tau * 13) * 0.09 +
      Math.sin(y * tau * 21) * 0.04 +
      panel * (0.1 + stitch * 0.19)
    );
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (height(x - 1, y) - height(x + 1, y)) * 0.65;
      const dy = (height(x, y - 1) - height(x, y + 1)) * 0.65;
      const length = Math.hypot(dx, dy, 1),
        i = (y * size + x) * 4;
      data[i] = Math.round(((dx / length) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((dy / length) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  shortsNormal = new THREE.DataTexture(data, size, size);
  shortsNormal.name = "athlete-shorts-twill-seam";
  shortsNormal.wrapS = shortsNormal.wrapT = THREE.RepeatWrapping;
  shortsNormal.repeat.set(1.5, 1.5);
  shortsNormal.anisotropy = 2;
  shortsNormal.needsUpdate = true;
  return shortsNormal;
}

/** Shared fine latex grain: gloves have a different surface from woven shirts.
 * 64 square pixels, generated once without a canvas or external asset. */
export function gloveLatexNormal(): THREE.DataTexture {
  if (latexNormal) return latexNormal;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const tau = (Math.PI * 2) / size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const nx = Math.sin(x * tau * 19) * 0.08 + Math.cos((x + y) * tau * 7) * 0.05;
      const ny = Math.cos(y * tau * 17) * 0.08 + Math.cos((x + y) * tau * 7) * 0.05;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      data[i] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  latexNormal = new THREE.DataTexture(data, size, size);
  latexNormal.name = "athlete-glove-latex";
  latexNormal.wrapS = latexNormal.wrapT = THREE.RepeatWrapping;
  latexNormal.repeat.set(8, 8);
  latexNormal.anisotropy = 4;
  latexNormal.needsUpdate = true;
  return latexNormal;
}

function makeDataTexture(
  key: string,
  size: number,
  repeat: number,
  colorSpace: THREE.ColorSpace,
  fill: (data: Uint8Array, size: number) => void,
): THREE.DataTexture {
  const hit = cache.get(key);
  if (hit instanceof THREE.DataTexture) return hit;
  const data = new Uint8Array(size * size * 4);
  fill(data, size);
  const texture = new THREE.DataTexture(data, size, size);
  texture.name = key;
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  cache.set(key, texture);
  return texture;
}

/** A shared radial iris atlas with feathered limbal ring, layered stroma
 * fibres, warm collarette heterochromia and subtle upper-lid cast shadow. */
export function irisColor(color: string): THREE.CanvasTexture | null {
  const texture = make(`iris-color:${color}`, 256, 1, (ctx, size) => {
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.5;
    // Deep rich base radial gradient (darker outer edge, brighter mid-stroma).
    const baseGrad = ctx.createRadialGradient(cx, cy, size * 0.12, cx, cy, maxR);
    baseGrad.addColorStop(0, "#14100d");
    baseGrad.addColorStop(0.28, color);
    baseGrad.addColorStop(0.76, color);
    baseGrad.addColorStop(1, "#090b0c");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // Multi-layered radial iris stroma fibres (deep crypts + bright radial threads).
    for (let i = 0; i < 360; i++) {
      const angle = (i * Math.PI * 2) / 360;
      const jitter = Math.sin(i * 3.7) * 0.025 + Math.cos(i * 7.1) * 0.015;
      const inner = size * (0.14 + 0.035 * Math.sin(i * 2.3));
      const outer = size * (0.45 + 0.028 * Math.sin(i * 3.1));
      const bright = i % 4 === 0;
      const warm = i % 9 === 0;
      ctx.strokeStyle = warm
        ? "rgba(235,196,120,0.34)"
        : bright
          ? "rgba(236,232,204,0.28)"
          : "rgba(10,14,14,0.38)";
      ctx.lineWidth = bright ? 1.1 : 0.85;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
      ctx.lineTo(
        cx + Math.cos(angle + jitter * 0.35) * outer,
        cy + Math.sin(angle + jitter * 0.35) * outer,
      );
      ctx.stroke();
    }

    // Warm central collarette ring around the pupil (lifelike heterochromia).
    const collarette = ctx.createRadialGradient(cx, cy, size * 0.15, cx, cy, size * 0.28);
    collarette.addColorStop(0, "rgba(180,128,58,0.0)");
    collarette.addColorStop(0.45, "rgba(195,142,66,0.32)");
    collarette.addColorStop(1, "rgba(180,128,58,0.0)");
    ctx.fillStyle = collarette;
    ctx.fillRect(0, 0, size, size);

    // Crisp feathered dark limbal ring around outer iris perimeter.
    const limbal = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, maxR);
    limbal.addColorStop(0, "rgba(0,0,0,0)");
    limbal.addColorStop(0.65, "rgba(8,10,12,0.38)");
    limbal.addColorStop(1, "rgba(4,6,8,0.82)");
    ctx.fillStyle = limbal;
    ctx.fillRect(0, 0, size, size);

    // Subtle upper-eyelid ambient shadow baked across the top 28% of the iris.
    const lidShadow = ctx.createLinearGradient(0, 0, 0, size * 0.42);
    lidShadow.addColorStop(0, "rgba(6,8,10,0.52)");
    lidShadow.addColorStop(0.55, "rgba(6,8,10,0.20)");
    lidShadow.addColorStop(1, "rgba(6,8,10,0)");
    ctx.fillStyle = lidShadow;
    ctx.fillRect(0, 0, size, size * 0.44);
  });
  if (texture) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Write tangent-space normals directly from a Float32 height field into RGBA bytes. */
function heightFieldToNormal(
  height: Float32Array,
  data: Uint8Array,
  size: number,
  strength: number,
) {
  const mask = size - 1;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    const row = y * size;
    const rowM = ym * size;
    const rowP = yp * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const dx = (height[row + xp]! - height[row + xm]!) * strength;
      const dy = (height[rowP + x]! - height[rowM + x]!) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (row + x) * 4;
      data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
}

/** Fine directional fibre grooves + bundled hair locks, available even before HD assets load. */
export function hairStrandNormal(): THREE.DataTexture {
  return makeDataTexture("hair-strands", 256, 2, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size);
    const tau = (Math.PI * 2) / size;
    for (let y = 0; y < size; y++) {
      const sw = Math.sin(y * tau * 2) * 0.55;
      const yPhase = y * tau * 2;
      for (let x = 0; x < size; x++) {
        const macroBundle = Math.sin(x * tau * 14 + sw * 0.8) * 0.36;
        const midClump = Math.sin(x * tau * 37 + sw * 1.3) * 0.34;
        const fineStrand = Math.sin(x * tau * 89 + yPhase) * 0.16;
        h[y * size + x] = 0.5 + (macroBundle + midClump + fineStrand) * 0.16;
      }
    }
    heightFieldToNormal(h, data, size, 1.35);
  });
}

function make(
  key: string,
  size: number,
  repeat: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
): THREE.CanvasTexture | null {
  const hit = cache.get(key);
  if (hit !== undefined) return hit as THREE.CanvasTexture | null;
  if (typeof document === "undefined") {
    cache.set(key, null);
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    cache.set(key, null);
    return null;
  }
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** trama de malha esportiva: fios cruzados finos + furinhos de ventilação */
export function jerseyWeaveNormal(): THREE.DataTexture {
  return makeDataTexture("jersey-weave", 128, 16, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size);
    const cell = 4;
    for (let y = 0; y < size; y++) {
      const cy = Math.floor(y / cell);
      const ly = y - cy * cell;
      for (let x = 0; x < size; x++) {
        const cx = Math.floor(x / cell);
        const lx = x - cx * cell;
        const isBorder = lx === 0 || ly === 0;
        const isPore = cx % 2 === 0 && cy % 2 === 0 && lx === 2 && ly === 2;
        h[y * size + x] = isPore ? 0.12 : isBorder ? 0.5 : (cx + cy) % 2 === 0 ? 0.85 : 0.34;
      }
    }
    heightFieldToNormal(h, data, size, 2.55);
  });
}

/** canelado vertical do meião */
export function sockRibNormal(): THREE.DataTexture {
  return makeDataTexture("sock-rib", 128, 10, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size);
    const tau = (Math.PI * 2) / size;
    for (let x = 0; x < size; x++) {
      const v = (60 + (0.5 + 0.5 * Math.sin(x * tau * 16)) * 160) / 255;
      for (let y = 0; y < size; y++) h[y * size + x] = v;
    }
    heightFieldToNormal(h, data, size, 3.6);
  });
}

/** poros e microrrelevo orgânico da pele em 256² */
export function skinPoreNormal(): THREE.DataTexture {
  return makeDataTexture("skin-pore", 256, 6, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size).fill(0.5);
    const tau = (Math.PI * 2) / size;
    // Subtle organic criss-cross skin micro-grain underneath pores.
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const grain =
          Math.sin((x + y * 0.7) * tau * 19) * 0.025 + Math.cos((x * 0.8 - y) * tau * 23) * 0.022;
        h[y * size + x] = 0.5 + grain;
      }
    }
    let s = 1234567;
    const rnd = () => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
    const mask = size - 1;
    for (let i = 0; i < 4200; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const delta = rnd() < 0.62 ? -0.17 : 0.12;
      h[y * size + x] = Math.max(0, Math.min(1, h[y * size + x]! + delta));
      h[y * size + ((x + 1) & mask)] = Math.max(
        0,
        Math.min(1, h[y * size + ((x + 1) & mask)]! + delta * 0.45),
      );
      h[((y + 1) & mask) * size + x] = Math.max(
        0,
        Math.min(1, h[((y + 1) & mask) * size + x]! + delta * 0.45),
      );
      h[((y + 1) & mask) * size + ((x + 1) & mask)] = Math.max(
        0,
        Math.min(1, h[((y + 1) & mask) * size + ((x + 1) & mask)]! + delta * 0.2),
      );
    }
    heightFieldToNormal(h, data, size, 1.25);
  });
}

/** couro sintético da chuteira: granulado fino */
export function bootGrainNormal(): THREE.DataTexture {
  return makeDataTexture("boot-grain", 128, 4, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size).fill(0.5);
    let s = 987654321;
    const rnd = () => {
      s ^= s << 13;
      s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5;
      s >>>= 0;
      return s / 4294967296;
    };
    const mask = size - 1;
    for (let i = 0; i < 1600; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const delta = rnd() < 0.5 ? -0.2 : 0.18;
      h[y * size + x] = Math.max(0, Math.min(1, h[y * size + x]! + delta));
      h[y * size + ((x + 1) & mask)] = Math.max(
        0,
        Math.min(1, h[y * size + ((x + 1) & mask)]! + delta * 0.5),
      );
    }
    heightFieldToNormal(h, data, size, 1.85);
  });
}

/** variação de brilho do tecido: áreas comprimidas e molhadas deixam de parecer plástico uniforme */
export function jerseyRoughness(): THREE.DataTexture {
  return makeDataTexture("jersey-roughness", 128, 10, THREE.NoColorSpace, (data, size) => {
    let seed = 0x51f15e;
    for (let i = 0; i < data.length; i += 4) {
      seed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      const x = (i / 4) % size;
      const weave = Math.sin(x * 0.72) * 8;
      const value = Math.round(
        Math.max(96, Math.min(232, 184 + weave + ((seed >>> 24) - 128) * 0.12)),
      );
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  });
}
