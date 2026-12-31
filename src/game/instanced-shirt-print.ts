import * as THREE from "three";

type Identity = { pid: string; name: string; number: number };
const CELL = 128;
export const PRINT_COLUMNS = 6,
  PRINT_ROWS = 4;

// Each slot follows the canonical player index, independently of the visible
// instance order. A replacement only changes its own cell, never the material.
export function createShirtPrintAtlas() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = CELL * PRINT_COLUMNS;
  canvas.height = CELL * PRINT_ROWS;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  const ids = new Array<string>(PRINT_COLUMNS * PRINT_ROWS);
  const numbers = new Int32Array(ids.length);
  const names = new Array<string>(ids.length);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const draw = (slot: number, p: Identity) => {
    if (slot < 0 || slot >= ids.length || !Number.isInteger(slot)) return;
    if (ids[slot] === p.pid && names[slot] === p.name && numbers[slot] === p.number) return;
    ids[slot] = p.pid;
    numbers[slot] = p.number;
    names[slot] = p.name;
    const x = (slot % PRINT_COLUMNS) * CELL,
      y = Math.floor(slot / PRINT_COLUMNS) * CELL;
    ctx.clearRect(x, y, CELL, CELL);
    ctx.fillStyle = "white";
    ctx.strokeStyle = "black";
    ctx.font = "bold 15px Arial,sans-serif";
    ctx.lineWidth = 2.5;
    const label = p.name.trim().split(/\s+/).at(-1)?.slice(0, 14).toUpperCase() ?? "";
    ctx.strokeText(label, x + 64, y + 20, 108);
    ctx.fillText(label, x + 64, y + 20, 108);
    ctx.font = "900 82px Arial,sans-serif";
    ctx.lineWidth = 6;
    ctx.strokeText(String(p.number), x + 64, y + 76, 96);
    ctx.fillText(String(p.number), x + 64, y + 76, 96);
    texture.needsUpdate = true;
  };
  return { texture, draw };
}
