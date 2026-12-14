import * as THREE from "three";
import { OwnedTextureCache } from "@/game/owned-texture-cache";
import { PITCH_WEAR_ZONES, pitchWearPixels } from "@/game/pitch-wear-layout";
import { LINES_H, LINES_W } from "./lines";

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Paint an irregular sward thinning atlas in metres. In the open broadcast
 * camera, the halos read as traffic lanes and subtle changes of species; up
 * close, smaller contrasting roots below remaining grass break the flat wash.
 * Its alpha is also used for the wet soil response; no second wear map.
 */
function make() {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  // Uniform texels per metre (920x624 on standard 115x78m padded field).
  const ppm = 8;
  const w = (c.width = Math.round(LINES_W * ppm));
  const h = (c.height = Math.round(LINES_H * ppm));
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const rand = rng(0xdea41);
  const xy = (x: number, z: number) => pitchWearPixels(x, z, w, h, LINES_W, LINES_H);
  const dab = (x: number, z: number, rx: number, rz: number, rgb: string, alpha: number) => {
    const [px, py] = xy(x, z);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(rx * ppm, rz * ppm);
    const soft = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    soft.addColorStop(0, `rgba(${rgb},${alpha})`);
    soft.addColorStop(0.53, `rgba(${rgb},${alpha * 0.62})`);
    soft.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = soft;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  };

  for (const zone of PITCH_WEAR_ZONES) {
    for (let i = 0; i < 20; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand());
      const shoulder = 0.28 + rand() * 0.36;
      dab(
        zone.x + Math.cos(a) * d * zone.rx * 0.73,
        zone.z + Math.sin(a) * d * zone.rz * 0.73,
        zone.rx * shoulder,
        zone.rz * shoulder,
        i % 3 ? "140,145,75" : "168,157,99",
        zone.strength * (0.1 + 0.18 * (1 - d)),
      );
    }
    const highTraffic = zone.soil >= 0.5;
    const isTrack = zone.rx > zone.rz * 2.4;
    if (highTraffic) {
      // Concentrated damp-soil patches drive realistic wet clearcoat sheen in
      // 6-yard goalmouths, penalty spots and assistant-referee tracks.
      const dampDabs = isTrack ? 12 : 9;
      for (let i = 0; i < dampDabs; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * 0.68;
        dab(
          zone.x + Math.cos(a) * d * zone.rx * 0.72,
          zone.z + Math.sin(a) * d * zone.rz * 0.72,
          zone.rx * (isTrack ? 0.24 : 0.31) * (0.65 + rand() * 0.5),
          zone.rz * (isTrack ? 0.36 : 0.31) * (0.65 + rand() * 0.5),
          i % 2 === 0 ? "52,41,25" : "98,87,52",
          zone.soil * (0.22 + 0.24 * (1 - d)),
        );
      }
    }
    const flecks = highTraffic ? 92 : 48;
    for (let i = 0; i < flecks; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 0.82;
      const [x, y] = xy(zone.x + Math.cos(a) * d * zone.rx, zone.z + Math.sin(a) * d * zone.rz);
      if (highTraffic && i % 3 === 0) {
        // Richer damp-soil & cleat micro-divots in goal mouths, penalty spots and touchlines.
        const divotAngle = isTrack ? (rand() - 0.5) * 0.35 : a;
        const divotLen = isTrack ? 1.2 + rand() * 2.4 : 0.65 + rand() * 1.65;
        const divotWidth = 0.3 + rand() * 0.7;
        const alpha = zone.soil * (0.34 + rand() * 0.46) * (1 - d * 0.8);
        ctx.fillStyle = `rgba(${i % 6 === 0 ? "34,27,16" : "46,38,23"},${alpha})`;
        ctx.beginPath();
        ctx.ellipse(x, y, divotLen, divotWidth, divotAngle, 0, Math.PI * 2);
        ctx.fill();
        if (i % 9 === 0) {
          // Pale bruised-thatch rim beside freshly cut divots.
          ctx.fillStyle = `rgba(154,142,88,${alpha * 0.45})`;
          ctx.beginPath();
          ctx.ellipse(
            x + Math.cos(divotAngle) * 0.65,
            y + Math.sin(divotAngle) * 0.65,
            divotLen * 0.72,
            divotWidth * 0.55,
            divotAngle,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        continue;
      }
      const light = i % 4 !== 0;
      ctx.fillStyle = `rgba(${light ? "118,101,61" : "62,63,35"},${zone.soil * (0.18 + rand() * 0.5) * (1 - d)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 0.45 + rand() * 1.45, 0.4 + rand() * 0.85, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

const cache = new OwnedTextureCache<string>(0);

/** Session-shared atlas; no texture streaming or simulation dependencies beyond pitch dimensions. */
export function pitchWearTexture() {
  if (typeof document === "undefined") return null;
  return cache.get("wear", make);
}

export function retainPitchWearTexture(texture: THREE.Texture | null) {
  return cache.retain(texture);
}
