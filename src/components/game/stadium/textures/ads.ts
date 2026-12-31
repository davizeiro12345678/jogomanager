import * as THREE from "three";
import { OwnedTextureCache } from "@/game/owned-texture-cache";

/**
 * Placas de LED da beira do campo: faixa longa com vários anúncios. A troca é
 * feita deslocando o `offset` da textura, sem redesenhar nada por quadro.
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
  dim: boolean,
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
      // Alone on every board, a white logo would outshine the ball. The ground and
      // the picture dim together: many logos bring a white ground of their own.
      if (dim) {
        ctx.fillStyle = "#00000050";
        ctx.fillRect(x + 3, 3, panel - 6, h - 6);
      }
      tex.needsUpdate = true;
    };
    img.src = `https://img.logo.dev/${encodeURIComponent(clean)}?token=${token}&size=256&format=png`;
  });
}

function build(primary: string, secondary: string, sponsors: string[], dim: boolean) {
  if (typeof document === "undefined") return null;
  const w = 2048;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return null;

  // An advert is four times wider than tall on the board and half that in the
  // canvas: drawing at double width keeps letters and logos in proportion.
  ctx.scale(0.5, 1);
  const panel = (w * 2) / SPONSORS.length;
  const accents = [
    primary,
    "#5aa9f0",
    "#e0b04a",
    secondary,
    "#3fcf92",
    "#ff8a78",
    primary,
    "#a894f0",
  ];
  const grounds = [
    "#14304a",
    "#0d3f80",
    "#26313b",
    "#33264a",
    "#0c553a",
    "#6d1b2a",
    "#173f5c",
    "#35296b",
  ];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  SPONSORS.forEach((label, i) => {
    const x = i * panel;
    ctx.fillStyle = grounds[i]!;
    ctx.fillRect(x, 0, panel, h);
    ctx.fillStyle = accents[i]!;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 62, 0);
    ctx.lineTo(x + 26, h);
    ctx.lineTo(x, h);
    ctx.fill();
    ctx.fillStyle = "#f4f8ff";
    ctx.font = "800 62px system-ui, sans-serif";
    const fit = Math.min(1, (panel * 0.78) / ctx.measureText(label).width);
    ctx.font = `800 ${Math.floor(62 * fit)}px system-ui, sans-serif`;
    ctx.fillText(label, x + panel * 0.54, h * 0.52);
  });
  // Edge of the cabinet, also read by its sides and back.
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, w * 2, 3);
  ctx.fillRect(0, h - 3, w * 2, 3);

  const tex = new THREE.CanvasTexture(c);
  if (sponsors.length) paintLogos(ctx, tex, sponsors, panel, h, dim);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

const cache = new OwnedTextureCache<string>(1);
export const retainAdTexture = (texture: THREE.Texture | null) => cache.retain(texture);

/** `dim`: the boards show one advert at a time, all along the pitch. */
export function adTexture(
  primary: string,
  secondary: string,
  sponsors: string[] = [],
  dim = false,
) {
  const key = `${primary}|${secondary}|${sponsors.join(",")}|${dim}`;
  return cache.get(key, () => build(primary, secondary, sponsors, dim));
}
