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
 * Mosaico de cartolinas: milhares de quadradinhos formando faixas
 * diagonais nas cores do clube, com falhas (torcedor que não levantou
 * a cartolina) para não parecer impresso.
 */
export function mosaicTexture(a: string, b: string) {
  const key = `${a}|${b}`;
  const hit = _mosaic.get(key);
  if (hit !== undefined) return hit;
  const made = cv(256, 128);
  if (!made) {
    _mosaic.set(key, null);
    return null;
  }
  const { c, ctx } = made;
  const rand = rng(0x70f0);
  // Individual 0.5 m-ish cards in a raked tier. The canvas is transparent,
  // so gaps expose real stadium geometry and close-range spectators.
  const cardWidth = 3;
  const cardHeight = 7;
  ctx.clearRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += cardHeight) {
    for (let x = 0; x < 256; x += cardWidth) {
      const r = rand();
      if (r < 0.14) continue; // an empty seat or a supporter not holding a card
      const band = Math.floor((x + y * 0.85) / 23) % 2 === 0;
      const col = r < 0.16 ? "#20252b" : r < 0.19 ? "#e8e8e8" : band ? a : b;
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.88 + rand() * 0.12;
      ctx.fillRect(x + 0.3 + (rand() - 0.5) * 0.35, y + 0.65 + (rand() - 0.5) * 0.45, 2.4, 5.7);
    }
  }
  ctx.globalAlpha = 1;
  const tex = finish(c);
  _mosaic.set(key, tex);
  return tex;
}

/* ------------------------------------------------------------------- faixa */

const _banner = new Map<string, THREE.Texture | null>();

const light = (color: THREE.Color) => 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;

/** Club colours are picked to sit side by side, not to be read on each other:
 * red letters vanish on a green cloth. Then the letters turn white or black. */
export function bannerInk(cloth: string, letters: string): string {
  const ground = light(new THREE.Color(cloth));
  const contrast = (ink: string) => {
    const own = light(new THREE.Color(ink));
    return (Math.max(own, ground) + 0.05) / (Math.min(own, ground) + 0.05);
  };
  if (contrast(letters) >= 4.5) return letters;
  return contrast("#ffffff") >= contrast("#101418") ? "#ffffff" : "#101418";
}

/** Faixa horizontal de torcida organizada, com texto e barra de cor. */
export function bannerTexture(text: string, bg: string, fg: string) {
  const key = `${text}|${bg}|${fg}`;
  const hit = _banner.get(key);
  if (hit !== undefined) return hit;
  const made = cv(512, 64);
  if (!made) {
    _banner.set(key, null);
    return null;
  }
  const { c, ctx } = made;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 64);
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, 512, 4);
  ctx.fillRect(0, 60, 512, 4);
  ctx.font = "bold 34px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = bannerInk(bg, fg);
  ctx.fillText(text.toUpperCase().slice(0, 26), 256, 34);
  // sujeira e vinco do pano
  const rand = rng(0xba71);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.06})`;
    ctx.fillRect(rand() * 512, 0, 1 + rand() * 2, 64);
  }
  const tex = finish(c);
  _banner.set(key, tex);
  return tex;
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
