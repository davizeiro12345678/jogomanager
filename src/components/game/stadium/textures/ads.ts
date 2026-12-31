import * as THREE from "three";
import { OwnedTextureCache } from "@/game/owned-texture-cache";

/**
 * Placas de LED da beira do campo: faixa longa com vários anúncios, brilho
 * de painel e leve varredura. A animação é feita deslocando o `offset` da
 * textura, sem redesenhar nada por quadro.
 */

const SPONSORS = [
  "MANAGER 3D",
  "COPA NACIONAL",
  "LIGA OFICIAL",
  "TORCIDA FC",
  "ESTÁDIO ARENA",
  "PATROCÍNIO",
  "FUTEBOL AO VIVO",
  "SUPER LIGA",
];

/**
 * Desenha o logo real de uma marca (Logo.dev) por cima do painel assim que a
 * imagem chega. Enquanto não chega, fica o painel de texto.
 */
function paintLogos(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  domains: string[],
  panel: number,
  h: number,
) {
  const token =
    import.meta.env["VITE_LOGO_DEV_API_KEY"] ||
    import.meta.env["VITE_LOVABLE_CONNECTOR_LOGO_DEV_API_KEY"];
  if (!token) return;
  domains.slice(0, SPONSORS.length).forEach((domain, i) => {
    const clean = domain
      .trim()
      .replace(/^https?:\/\//, "")
      .replace(/\/.*$/, "");
    if (!clean) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const x = i * panel;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + 3, 3, panel - 6, h - 6);
      const ratio = Math.min((panel - 30) / img.width, (h - 30) / img.height);
      const w2 = img.width * ratio;
      const h2 = img.height * ratio;
      ctx.drawImage(img, x + (panel - w2) / 2, (h - h2) / 2, w2, h2);
      tex.needsUpdate = true;
    };
    img.src = `https://img.logo.dev/${encodeURIComponent(clean)}?token=${token}&size=256&format=png`;
  });
}

function build(primary: string, secondary: string, sponsors: string[]) {
  if (typeof document === "undefined") return null;
  const w = 2048;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  const n = SPONSORS.length;
  const panel = w / n;
  const indexColor = [
    primary,
    "#0f5298",
    "#c99732",
    secondary,
    "#18795a",
    "#b83244",
    primary,
    "#5b4899",
  ];
  const bgPair: ReadonlyArray<readonly [string, string]> = [
    ["#182736", "#0b1118"],
    ["#0d3266", "#071834"],
    ["#1b2530", "#0c1118"],
    ["#231b2c", "#0f0c16"],
    ["#0c4b34", "#062319"],
    ["#471620", "#1e090f"],
    ["#132a42", "#09131e"],
    ["#271f47", "#120d22"],
  ];
  for (let i = 0; i < n; i++) {
    const x = i * panel;
    const [topBg, bottomBg] = bgPair[i % bgPair.length]!;
    const g = ctx.createLinearGradient(x, 0, x + panel, h);
    g.addColorStop(0, topBg);
    g.addColorStop(1, bottomBg);
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, panel, h);

    // Broadcast LED ribbon bars and vibrant team/league accents.
    const accent = indexColor[i]!;
    ctx.fillStyle = accent;
    ctx.fillRect(x + panel * 0.08, 6, panel * 0.84, 5);
    ctx.fillRect(x + panel * 0.12, h - 13, panel * 0.76, 5);
    ctx.fillRect(x + panel * 0.05, h * 0.28, 4, h * 0.44);
    ctx.fillStyle = "#f4f8ff";
    // Fit the label to its panel instead of letting fillText squash it.
    const label = SPONSORS[i]!;
    let size = Math.min(48, h * 0.62);
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    const maxW = panel * 0.82;
    const measured = ctx.measureText(label).width;
    if (measured > maxW) size = Math.floor((size * maxW) / measured);
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Crisp double-stroke glow without a canvas shadow filter.
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeText(label, x + panel / 2, h / 2);
    ctx.strokeStyle = "rgba(244,248,255,0.3)";
    ctx.lineWidth = 1.5;
    ctx.strokeText(label, x + panel / 2, h / 2);
    ctx.fillText(label, x + panel / 2, h / 2);

    // moldura do painel
    ctx.strokeStyle = "rgba(0,0,0,0.7)";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, 1.5, panel - 3, h - 3);
  }

  // grade de pixels do LED + varredura horizontal
  ctx.globalCompositeOperation = "multiply";
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, y, w, 0.9);
  }
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(c);
  if (sponsors.length) paintLogos(ctx, tex, sponsors, panel, h);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

const cache = new OwnedTextureCache<string>(1);
export const retainAdTexture = (texture: THREE.Texture | null) => cache.retain(texture);

export function adTexture(primary: string, secondary: string, sponsors: string[] = []) {
  const key = `${primary}|${secondary}|${sponsors.join(",")}`;
  return cache.get(key, () => build(primary, secondary, sponsors));
}
