import * as THREE from "three";

/**
 * Bandeirões, faixas e mosaicos da torcida.
 *
 * As cores vêm dos clubes em jogo, então há um pequeno cache por par de
 * cores (no máximo alguns itens por partida).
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

function cv(w: number, h: number) {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  return { c, ctx };
}

function finish(c: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------ mosaico setor */

const _mosaic = new Map<string, THREE.Texture | null>();

/**
 * Letters of a card mosaic: whether the card at these shares of the sheet, from
 * the left and from its lowest row, belongs to one. `width` is what they may take
 * of its 140 columns. Null without a canvas.
 */
export function cardLetters(text: string, width = 100) {
  const made = cv(140, 36);
  if (!made) return null;
  const { ctx } = made;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // A heavier cut closes the holes of an R once a person is a whole pixel.
  ctx.font = "700 42px system-ui, sans-serif";
  // Each letter keeps its own cell, or a tight F and L read as one.
  const cell = width / text.length;
  for (let i = 0; i < text.length; i++)
    ctx.fillText(text[i]!.toUpperCase(), 70 + (i + 0.5) * cell - width / 2, 22, cell * 0.84);
  const { data } = ctx.getImageData(0, 0, 140, 36);
  return (across: number, up: number) =>
    data[(Math.floor((1 - up) * 36) * 140 + Math.floor(across * 140)) * 4 + 3]! > 100;
}

/**
 * Mosaico de cartolinas: milhares de quadradinhos formando a sigla do
 * clube, com falhas (torcedor que não levantou a cartolina) para não
 * parecer impresso.
 */
export function mosaicTexture(short: string, a: string, b: string) {
  const key = `${short}|${a}|${b}`;
  const hit = _mosaic.get(key);
  if (hit !== undefined) return hit;
  // Twice the pixels of the grid the cards are laid out in, for a clean cut.
  const made = cv(512, 256);
  if (!made) {
    _mosaic.set(key, null);
    return null;
  }
  const { c, ctx } = made;
  const letters = cardLetters(short);
  const ink = bannerInk(a, b);
  const rand = rng(0x70f0);
  // Cards of 60 cm in a raked tier. The canvas is transparent, so the heads and
  // the steps show between the rows and where somebody holds none.
  ctx.scale(2, 2);
  const cardWidth = 3;
  const cardHeight = 7;
  ctx.clearRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += cardHeight) {
    for (let x = 0; x < 256; x += cardWidth) {
      const r = rand();
      if (r < 0.045) continue; // an empty seat or a supporter not holding a card
      const inked = letters?.((x + 1.5) / 256, 1 - (y + 3.5) / 128);
      const left = x + 0.2 + (rand() - 0.5) * 0.3;
      const top = y + 0.7 + (rand() - 0.5) * 0.9;
      ctx.fillStyle = r < 0.06 ? "#20252b" : inked ? ink : a;
      ctx.fillRect(left, top, 2.65, 5.6);
      // No two arms hold the paper at the same angle to the light, and the row
      // above leaves its shade along the top of each one.
      ctx.fillStyle = "#0a0d12";
      ctx.globalAlpha = rand() * 0.2;
      ctx.fillRect(left, top, 2.65, 5.6);
      ctx.globalAlpha = 0.22;
      ctx.fillRect(left, top, 2.65, 0.9);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 1;
  const tex = finish(c);
  _mosaic.set(key, tex);
  return tex;
}

/* ------------------------------------------------------------------- faixa */

export const light = (color: THREE.Color) => 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;

/** Club colours are picked to sit side by side, not to be read on each other:
 * red letters vanish on a green cloth. Then the letters turn white or black. */
export function bannerInk(cloth: string, letters: string): string {
  const ground = light(new THREE.Color(cloth));
  const contrast = (ink: string) => {
    const own = light(new THREE.Color(ink));
    return (Math.max(own, ground) + 0.05) / (Math.min(own, ground) + 0.05);
  };
  // Shade and night swallow dark letters: they stay only where white fails.
  const pale = contrast("#ffffff") >= 3.5;
  const lighter = light(new THREE.Color(letters)) > ground;
  if (contrast(letters) >= 4.5 && (lighter || !pale)) return letters;
  return pale ? "#ffffff" : "#101418";
}

/** What supporters paint; the first cloth carries the name of the club. */
const WORDS = [
  "torcida fiel",
  "aqui é nosso",
  "amor eterno",
  "raça e paixão",
  "até o fim",
  "nossa casa, nossa lei",
  "sempre contigo",
];
export const BANNER_ROWS = WORDS.length + 1;

/** Todas as faixas da torcida numa folha só: um material e um desenho. */
export function bannerSheet(name: string, a: string, b: string) {
  const made = cv(512, 64 * BANNER_ROWS);
  if (!made) return null;
  const { c, ctx } = made;
  const rand = rng(0xba71);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [name, ...WORDS].forEach((text, i) => {
    const y = i * 64;
    // Painted on club cloth, on a bed sheet or on black.
    const ground = [a, b, "#e4e0d4", "#15171a"][i % 4]!;
    const ink = bannerInk(ground, i % 4 === 1 ? a : b);
    ctx.fillStyle = ground;
    ctx.fillRect(0, y, 512, 64);
    ctx.fillStyle = i % 4 === 2 ? a : ink;
    ctx.fillRect(0, y + 3, 512, 4);
    ctx.fillRect(0, y + 57, 512, 4);
    ctx.font = `${i % 3 ? "italic " : ""}900 38px system-ui, sans-serif`;
    ctx.fillStyle = ink;
    ctx.fillText(text.toUpperCase(), 256, y + 34, 470);
    // sujeira e vinco do pano
    for (let k = 0; k < 36; k++) {
      ctx.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.06})`;
      ctx.fillRect(rand() * 512, y, 1 + rand() * 2, 64);
    }
  });
  return finish(c);
}

/** Fita de telas do balcão: nome do clube, lema e setas nas cores da casa. */
export function ribbonTexture(name: string, a: string, b: string) {
  const made = cv(2048, 64);
  if (!made) return null;
  const { c, ctx } = made;
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 2048, 64);
  // A screen keeps its ground dark, so the letters are what shines.
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.fillRect(0, 0, 2048, 64);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 46px system-ui, sans-serif";
  [name, "a nossa casa"].forEach((text, half) => {
    const x = half * 1024;
    for (let k = 0; k < 6; k++) {
      ctx.fillStyle = k % 2 ? a : b;
      ctx.beginPath();
      [0, 26, 50, 26, 0, 24].forEach((dx, corner) =>
        ctx.lineTo(x + 20 + k * 30 + dx, [0, 0, 32, 64, 64, 32][corner]!),
      );
      ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text.toUpperCase(), x + 620, 35, 760);
  });
  const texture = finish(c);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

/* -------------------------------------------------------------- bandeirão */

const _flag = new Map<string, THREE.Texture | null>();

/** Bandeirão grande atrás do gol: listras, escudo abstrato e desgaste. */
export function bigFlagTexture(a: string, b: string) {
  const key = `${a}|${b}`;
  const hit = _flag.get(key);
  if (hit !== undefined) return hit;
  const made = cv(512, 320);
  if (!made) {
    _flag.set(key, null);
    return null;
  }
  const { c, ctx } = made;
  const rand = rng(0xf1a9);
  ctx.fillStyle = a;
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = b;
  for (let i = 0; i < 512; i += 96) ctx.fillRect(i, 0, 48, 320);
  // "escudo" simplificado no centro
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.moveTo(256, 70);
  ctx.lineTo(340, 110);
  ctx.lineTo(340, 190);
  ctx.quadraticCurveTo(256, 262, 172, 190);
  ctx.lineTo(172, 110);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = b;
  ctx.beginPath();
  ctx.arc(256, 158, 34, 0, Math.PI * 2);
  ctx.fill();
  // desgaste do pano
  for (let i = 0; i < 200; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.02 + rand() * 0.06})`;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 320, 4 + rand() * 26, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finish(c);
  _flag.set(key, tex);
  return tex;
}
