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
      const w = 14 + rand() * 26;
      const h = (layer ? 26 : 44) + rand() * rand() * (layer ? 40 : 80);
      const top = HEIGHT - h;
      c.fillRect(x, top, w, h);
      c.fillStyle = night ? "#e8bd83" : "#ffffff24";
      for (let y = top + 4; y < HEIGHT - 12; y += 5)
        for (let at = x + 2; at < x + w - 3; at += 4)
          if (rand() < (night ? 0.2 : 0.8)) c.fillRect(at, y, 2, 2);
      x += w;
    }
  });
  c.fillRect(0, HEIGHT - 2, WIDTH, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
