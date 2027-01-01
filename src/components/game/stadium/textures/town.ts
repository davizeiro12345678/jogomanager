import * as THREE from "three";
import type { TimeOfDay } from "@/game/matchday";
import { createStadiumCosmeticRng } from "../stadium-cosmetics";

type Ground = CanvasRenderingContext2D;

/** Hills, far blocks, near blocks and trees. By day the haze of the scene does the
 * rest; at night it would turn the lit windows off, so there it is painted. */
const TONES: Record<TimeOfDay, { hills: string; blocks: [string, string]; trees: string }> = {
  dia: { hills: "#7d95a0", blocks: ["#8b8a86", "#75706a"], trees: "#33462f" },
  entardecer: { hills: "#6d5a72", blocks: ["#6d5768", "#53424d"], trees: "#2b2d2a" },
  noite: { hills: "#0c1430", blocks: ["#141d38", "#0e1529"], trees: "#0a1015" },
};
/** Light and dark side of a wall, and what its glass sends back. */
const LIGHT: Record<TimeOfDay, { sun: string; shade: string; glass: string }> = {
  dia: { sun: "rgba(255,241,214,0.34)", shade: "rgba(22,34,58,0.34)", glass: "#2c3b4bb0" },
  entardecer: { sun: "rgba(255,166,104,0.36)", shade: "rgba(20,16,44,0.4)", glass: "#241f33b8" },
  noite: { sun: "rgba(120,150,210,0.07)", shade: "rgba(0,0,8,0.3)", glass: "#080d1cb0" },
};
const LAMPS = ["#ffd9a0", "#f3c483", "#d9e4f2", "#ffe9c8"];
/** The sheet is laid out on this grid and painted with two pixels to its height,
 * which makes them square on the band around the ground. */
const WIDTH = 2048;
const HEIGHT = 128;
const FLOOR = 7;

/** What stands on a flat roof: stair head, water tank, mast. */
function paintRoof(c: Ground, x: number, top: number, w: number, kind: number, tall: boolean) {
  c.fillRect(x + w * 0.3, top - 4, Math.min(9, w * 0.3), 4);
  if (kind < 0.5) c.fillRect(x + w * 0.62, top - 3, 6, 3);
  if (tall) c.fillRect(x + w * 0.42, top - 11, 1, 11);
}

/** Every club has a town of its own, the same one at any hour. */
export function paintTown(time: TimeOfDay, club: string) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT * 2;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.scale(1, 2);
  const rand = createStadiumCosmeticRng(club, "town", 0, 0);
  // Windows have draws of their own: lights must not move the blocks at night.
  const pane = createStadiumCosmeticRng(club, "town-windows", 0, 0);
  const night = time === "noite";
  const tones = TONES[time];
  const light = LIGHT[time];

  // Hills behind the town, in whole waves so that the sheet closes on itself.
  c.fillStyle = tones.hills;
  const turn = (Math.PI * 2) / WIDTH;
  const phase = rand() * 6;
  for (let x = 0; x < WIDTH; x += 8) {
    const rise =
      30 +
      9 * Math.sin(x * turn * 3 + phase) +
      6 * Math.sin(x * turn * 7 + phase * 2) +
      2 * Math.sin(x * turn * 23 + phase * 3);
    c.fillRect(x, HEIGHT - rise, 8, rise);
  }

  tones.blocks.forEach((tone, layer) => {
    for (let x = 0; x < WIDTH; x += 5 + rand() * 7) {
      const w = 26 + rand() * 46;
      const h = (layer ? 24 : 40) + rand() * rand() * (layer ? 42 : 64);
      const top = HEIGHT - h;
      const kind = rand();
      c.fillStyle = tone;
      paintRoof(c, x, top, w, kind, h > 70);
      c.fillRect(x, top, w, h);
      // No two walls of the same paint: some warm render, some bare concrete.
      const grey = Math.round(rand() * 255);
      const warm = Math.round(grey * (0.78 + 0.2 * kind));
      c.fillStyle = `rgba(${grey},${Math.round((grey + warm) / 2)},${warm},${night ? 0.1 : 0.24})`;
      c.fillRect(x, top, w, h);
      // The corner of the block: one wall in the light and a narrower one in shade.
      const turned = w * (0.62 + 0.2 * rand());
      c.fillStyle = light.sun;
      c.fillRect(x, top, turned, h);
      c.fillStyle = light.shade;
      c.fillRect(x + turned, top, w - turned, h);
      // Parapet against the sky.
      c.fillStyle = night ? "#ffffff0a" : "#ffffff40";
      c.fillRect(x, top, w, 0.8);

      // Offices wear bands of glass, flats have balconies, the rest a window here
      // and there. At night whole floors are dark and the others lit in patches.
      const style = kind < 0.34 ? "office" : kind < 0.74 ? "flats" : "plain";
      const step = style === "office" ? 5 : style === "flats" ? 8 : 9;
      const wide = style === "office" ? 4.2 : style === "flats" ? 4.6 : 3;
      for (let y = top + 4.5; y < HEIGHT - 10; y += FLOOR) {
        const awake = night && pane() < (style === "office" ? 0.35 : 0.75);
        for (let at = x + 3; at < x + w - wide - 1; at += step) {
          if (at < x + turned && at + wide > x + turned) continue;
          const roll = pane();
          if (style === "plain" && roll > 0.6) continue;
          const lit = awake && roll < 0.42;
          c.globalAlpha = lit ? 0.45 + roll : at > x + turned ? 0.75 : 1;
          c.fillStyle = lit ? LAMPS[Math.floor(roll * 97) % LAMPS.length]! : light.glass;
          c.fillRect(at, y, wide, 3.2);
          // Some panes catch the sky.
          if (!night && roll > 0.86) {
            c.fillStyle = "#e9f2fa90";
            c.fillRect(at, y, wide, 1.3);
          }
        }
        c.globalAlpha = 1;
        if (style === "flats" && !night) {
          c.fillStyle = "#ffffff2e";
          c.fillRect(x + 1.5, y + 3.4, turned - 3, 0.9);
        }
      }
      if (night && h > 78) {
        c.fillStyle = "#ff4a3a";
        c.fillRect(x + w * 0.42 - 0.5, top - 12, 2, 1);
      }
      x += w;
    }
    // Each row of the town loses its feet in the haze, or in the glow of the street.
    const haze = c.createLinearGradient(0, HEIGHT - 34, 0, HEIGHT);
    haze.addColorStop(0, night ? "rgba(255,170,90,0)" : "rgba(205,218,228,0)");
    haze.addColorStop(1, night ? "rgba(255,170,90,0.17)" : "rgba(205,218,228,0.3)");
    c.fillStyle = haze;
    c.fillRect(0, HEIGHT - 34, WIDTH, 34);
  });

  // Tree tops in front of everything: a dark crown, and leaves in the light on it.
  for (let x = 0; x < WIDTH; x += 7 + rand() * 9) {
    const size = 5 + rand() * 5;
    const y = HEIGHT - 3 - rand() * 5;
    c.fillStyle = tones.trees;
    c.beginPath();
    c.ellipse(x, y, size * 1.6, size, 0, 0, 7);
    c.fill();
    c.fillStyle = night ? "#ffffff08" : "#c8d88a26";
    c.beginPath();
    c.ellipse(x - size * 0.4, y - size * 0.35, size * 0.9, size * 0.5, 0, 0, 7);
    c.fill();
  }
  c.fillStyle = tones.trees;
  c.fillRect(0, HEIGHT - 2, WIDTH, 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  // Painted twice around the ground: twice the detail in the same memory.
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.x = 2;
  texture.anisotropy = 4;
  return texture;
}
