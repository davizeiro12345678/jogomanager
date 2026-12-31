import * as THREE from "three";
import type { TimeOfDay } from "@/game/matchday";
import { createStadiumCosmeticRng } from "../stadium-cosmetics";

/** Far blocks, near blocks, trees and street. By day the haze of the scene does
 * the rest; at night it would turn the lit windows off, so there it is painted. */
const TONES: Record<TimeOfDay, [string, string, string]> = {
  dia: ["#6f7d8a", "#525f6a", "#35423a"],
  entardecer: ["#5f4c66", "#433748", "#2b2b32"],
  noite: ["#141d38", "#0e1529", "#0a1015"],
};
const WIDTH = 2048;
const HEIGHT = 128;

/** Every club has a town of its own, the same one at any hour. */
export function paintTown(time: TimeOfDay, club: string) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const rand = createStadiumCosmeticRng(club, "town", 0, 0);
  // Windows have draws of their own: lights must not move the blocks at night.
  const pane = createStadiumCosmeticRng(club, "town-windows", 0, 0);
  const night = time === "noite";
  TONES[time].forEach((tone, layer) => {
    for (let x = 0; x < WIDTH; x += 6 + rand() * 4) {
      c.fillStyle = tone;
      if (layer === 2) {
        // Tree tops in front of everything.
        c.beginPath();
        c.arc(x, HEIGHT - 3 - rand() * 6, 6 + rand() * 7, 0, 7);
        c.fill();
        continue;
      }
      const w = 28 + rand() * 52;
      const h = (layer ? 26 : 44) + rand() * rand() * (layer ? 40 : 60);
      const top = HEIGHT - h;
      c.fillRect(x, top, w, h);
      // No two walls of the same paint, and one side of each in the shade.
      const grey = Math.round(rand() * 255);
      c.fillStyle = `rgba(${grey},${grey},${grey},0.17)`;
      c.fillRect(x, top, w, h);
      c.fillStyle = "#00000038";
      c.fillRect(x + w - 9, top, 9, h);
      // Offices wear bands of glass, homes a window here and there.
      const glass = (w * 7) % 2 < 1;
      for (let y = top + 5; y < HEIGHT - 12; y += 7) {
        c.fillStyle = night ? (glass ? "#c9d4e0" : "#e8bd83") : "#1f2a3466";
        // At night whole floors are dark; the rest is lit in patches.
        const share = night ? (pane() < 0.6 ? 0 : 0.45) : glass ? 1 : 0.6;
        for (let at = x + 3; at < x + w - 12; at += 7)
          if (pane() < share) c.fillRect(at, y, glass ? 6 : 3, 3);
      }
      x += w + 6;
    }
  });
  c.fillRect(0, HEIGHT - 2, WIDTH, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Painted twice around the ground: twice the detail in the same memory.
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.x = 2;
  texture.anisotropy = 4;
  return texture;
}
