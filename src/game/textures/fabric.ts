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

export function hairFiberColor(color: string): THREE.DataTexture {
  return makeDataTexture(`hair-color:${color}`, 128, 1, THREE.SRGBColorSpace, (data, size) => {
    const rgb = { r: 1, g: 1, b: 1 };
    new THREE.Color(color).getRGB(rgb, THREE.SRGBColorSpace);
    const br = rgb.r * 255;
    const bg = rgb.g * 255;
    const bb = rgb.b * 255;
    const tau = (Math.PI * 2) / size;
    for (let y = 0; y < size; y++) {
      const v = y / (size - 1);
      // Deeper tone at the roots with subtle lift toward the tips/crown.
      const rootToTip = 0.83 + 0.17 * THREE.MathUtils.smoothstep(v, 0.0, 0.72);
      const crownEnv = Math.exp(-(((v - 0.7) / 0.14) ** 2));
      const baseWave = Math.sin(y * tau * 2);
      for (let x = 0; x < size; x++) {
        const wave = baseWave + Math.sin(x * tau * 3) * 0.35;
        // Clumped strand locks + fine individual hair fibers.
        const clump = Math.sin(x * tau * 11 + wave * 0.85) * 0.085;
        const strand = Math.sin(x * tau * 38 + wave * 1.4) * 0.075;
        const fine = Math.cos(x * tau * 73 - y * tau * 2) * 0.035;
        // Subtle horizontal crown highlight modulation broken up by locks.
        const crownSheen = crownEnv * (0.045 + 0.045 * (0.5 + 0.5 * Math.sin(x * tau * 19 + wave)));
        const delta = clump + strand + fine;
        const gain = rootToTip * (1 + delta) + crownSheen;
        const lift = delta + crownSheen > 0 ? 4 : 0;
        const i = (y * size + x) * 4;
        data[i] = Math.max(0, Math.min(255, Math.round(br * gain + lift)));
        data[i + 1] = Math.max(0, Math.min(255, Math.round(bg * gain + lift * 0.8)));
        data[i + 2] = Math.max(0, Math.min(255, Math.round(bb * (gain - crownSheen * 0.15))));
        data[i + 3] = 255;
      }
    }
  });
}

export function hairlineMask(): THREE.DataTexture {
  const texture = makeDataTexture("hairline-mask", 128, 1, THREE.NoColorSpace, (data, size) => {
    for (let y = 0; y < size; y++) {
      // DataTexture has flipY=false: y=0 maps to UV v=0 (hairline edge).
      const v = y / (size - 1);
      for (let x = 0; x < size; x++) {
        const edge = 0.012 + 0.006 * (0.5 + 0.5 * Math.sin(x * 1.1));
        const a = Math.round(THREE.MathUtils.smoothstep(v, edge, edge + 0.055) * 255);
        const i = (y * size + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = a;
        data[i + 3] = 255;
      }
    }
  });
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function beardFiberMask(stubble = false): THREE.DataTexture {
  return makeDataTexture(
    `beard-fiber-mask:${stubble}`,
    128,
    1,
    THREE.NoColorSpace,
    (data, size) => {
      const base = stubble ? 48 : 185;
      for (let i = 0; i < data.length; i += 4) {
        data[i] = data[i + 1] = data[i + 2] = base;
        data[i + 3] = 255;
      }
      let state = 173;
      const random = () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
      };
      const whiskerCount = stubble ? 1400 : 2000;
      for (let w = 0; w < whiskerCount; w++) {
        const x0 = Math.floor(random() * size);
        const y0 = Math.floor(random() * size);
        const len = stubble ? 1 : 2 + Math.floor(random() * 2);
        const dx = random() < 0.35 ? (random() < 0.5 ? -1 : 1) : 0;
        const grey = Math.round(180 + random() * 75);
        for (let step = 0; step < len; step++) {
          const px = (x0 + (step > 0 ? dx : 0) + size) % size;
          const py = Math.min(size - 1, y0 + step);
          const idx = (py * size + px) * 4;
          data[idx] = data[idx + 1] = data[idx + 2] = grey;
        }
      }
      for (let y = 0; y < size; y++) {
        const v = y / (size - 1);
        for (let x = 0; x < size; x++) {
          const edge = 0.008 + 0.012 * (0.5 + 0.5 * Math.sin(x * 2 * 1.7));
          const fade =
            THREE.MathUtils.smoothstep(v, edge, 0.12) *
            (1 - THREE.MathUtils.smoothstep(v, 0.89, 1 - edge));
          const i = (y * size + x) * 4;
          const shaded = Math.round(data[i]! * fade);
          data[i] = data[i + 1] = data[i + 2] = shaded;
        }
      }
    },
  );
}

export function beardFiberColor(color: string): THREE.DataTexture {
  return makeDataTexture(`beard-color:${color}`, 128, 1, THREE.SRGBColorSpace, (data, size) => {
    const rgb = { r: 1, g: 1, b: 1 };
    new THREE.Color(color).getRGB(rgb, THREE.SRGBColorSpace);
    const br = Math.round(rgb.r * 255);
    const bg = Math.round(rgb.g * 255);
    const bb = Math.round(rgb.b * 255);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = br;
      data[i + 1] = bg;
      data[i + 2] = bb;
      data[i + 3] = 255;
    }
    let state = 0x91e10;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let w = 0; w < 1600; w++) {
      const x0 = Math.floor(random() * size);
      const y0 = Math.floor(random() * size);
      const len = 2 + Math.floor(random() * 2);
      const highlight = w % 3 === 0;
      for (let step = 0; step < len; step++) {
        const px = x0;
        const py = Math.min(size - 1, y0 + step);
        const idx = (py * size + px) * 4;
        if (highlight) {
          data[idx] = Math.round(br * 0.87 + 240 * 0.13);
          data[idx + 1] = Math.round(bg * 0.87 + 218 * 0.13);
          data[idx + 2] = Math.round(bb * 0.87 + 191 * 0.13);
        } else {
          data[idx] = Math.round(br * 0.78 + 3 * 0.22);
          data[idx + 1] = Math.round(bg * 0.78 + 5 * 0.22);
          data[idx + 2] = Math.round(bb * 0.78 + 4 * 0.22);
        }
      }
    }
  });
}

/** A shared radial iris atlas, with a dark limbal edge and fine fibres. */
export function irisColor(color: string): THREE.CanvasTexture | null {
  const texture = make(`iris-color:${color}`, 128, 1, (ctx, size) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 240; i++) {
      const angle = (i * Math.PI * 2) / 240;
      const inner = size * (0.17 + 0.04 * Math.sin(i * 1.9));
      const outer = size * (0.47 + 0.025 * Math.sin(i * 2.7));
      ctx.strokeStyle = i % 3 === 0 ? "rgba(230,222,176,0.25)" : "rgba(16,21,16,0.36)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(size / 2 + Math.cos(angle) * inner, size / 2 + Math.sin(angle) * inner);
      ctx.lineTo(size / 2 + Math.cos(angle) * outer, size / 2 + Math.sin(angle) * outer);
      ctx.stroke();
    }
    const shade = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.32,
      size / 2,
      size / 2,
      size * 0.5,
    );
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(6,12,10,0.65)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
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

/** Fine directional fibre grooves, available even before HD assets load. */
export function hairStrandNormal(): THREE.DataTexture {
  return makeDataTexture("hair-strands", 128, 2, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size);
    const tau = (Math.PI * 2) / size;
    for (let y = 0; y < size; y++) {
      const sw = Math.sin(y * tau) * 0.45;
      const yPhase = y * tau;
      for (let x = 0; x < size; x++) {
        const groove = Math.sin(x * tau * 43 + sw) * 0.42 + Math.sin(x * tau * 80 + yPhase) * 0.12;
        h[y * size + x] = 0.5 + groove * 0.125;
      }
    }
    heightFieldToNormal(h, data, size, 0.85);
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

/** poros e microrrelevo da pele */
export function skinPoreNormal(): THREE.DataTexture {
  return makeDataTexture("skin-pore", 128, 6, THREE.NoColorSpace, (data, size) => {
    const h = new Float32Array(size * size).fill(0.5);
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
    for (let i = 0; i < 1400; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const delta = rnd() < 0.6 ? -0.18 : 0.15;
      h[y * size + x] = Math.max(0, Math.min(1, h[y * size + x]! + delta));
      h[y * size + ((x + 1) & mask)] = Math.max(
        0,
        Math.min(1, h[y * size + ((x + 1) & mask)]! + delta * 0.45),
      );
      h[((y + 1) & mask) * size + x] = Math.max(
        0,
        Math.min(1, h[((y + 1) & mask) * size + x]! + delta * 0.45),
      );
    }
    heightFieldToNormal(h, data, size, 1.1);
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

/** rugosidade irregular da pele, compartilhada por todos os jogadores em qualidade alta */
export function skinRoughness(): THREE.DataTexture {
  return makeDataTexture("skin-roughness", 128, 6, THREE.NoColorSpace, (data) => {
    let seed = 0x93a11;
    for (let i = 0; i < data.length; i += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const value = 142 + ((seed >>> 25) & 31);
      data[i] = value;
      data[i + 1] = value;
      data[i + 2] = value;
      data[i + 3] = 255;
    }
  });
}
