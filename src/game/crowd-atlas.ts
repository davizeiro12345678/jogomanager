import { crowdBackdropShirt } from "./stadium-visual-calibration";

export const CROWD_ATLAS_WIDTH = 2048;
export const CROWD_ATLAS_HEIGHT = 320;

export type CrowdAtlasInput = Readonly<{
  homeColor: string;
  awayColor: string;
  occupancy: number;
  /** Texels per authored unit. Two keeps heads round from the touchline. */
  detail?: 1 | 2;
}>;

/** One deterministic painter serves the worker and compatibility path. */
export function paintCrowdAtlas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  { homeColor, awayColor, occupancy, detail = 1 }: CrowdAtlasInput,
) {
  const neutral = ["#c0c2c3", "#3d4c61", "#9b927c", "#5b685f", "#737b85", "#483c38"];
  const skin = ["#e4b991", "#bc825b", "#985d3e", "#633d2c"];
  const hair = ["#27201d", "#4b392b", "#232629", "#71695c"];
  const aisleColumns = new Set([39, 86, 139, 189]);
  let seed = 0x9e3779b9;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  const rows = 20;
  const columns = 224;
  ctx.scale(0.76 * detail, detail);
  for (let row = 0; row < rows; row++) {
    const y = 5 + row * 16 + random() * 2;
    for (let col = 0; col < columns; col++) {
      const upperPocket = row < 3 && (col < 14 || col > columns - 15) ? 0.84 : 1;
      if (random() > occupancy * upperPocket || aisleColumns.has(col)) continue;
      const x = 1.5 + col * 12 + (row % 2) * 4.1 + random() * 3.1;
      const seatY = y + (random() - 0.5) * 3.8;
      ctx.save();
      ctx.translate(x, seatY);
      ctx.scale(
        (random() < 0.5 ? -1 : 1) * (0.93 + 0.13 * Math.sin(col * 7 + row)),
        0.99 + 0.13 * Math.cos(row * 57 + col * 32),
      );
      ctx.translate(-4.5, 0);
      const shirt = crowdBackdropShirt(row, col, columns, homeColor, awayColor, neutral);
      // A second deterministic hash controls clothing, so patterns do not
      // move the seat/skin random sequence when other detail is added.
      const clothing = (Math.imul(row + 13, 0x45d9f3b) ^ Math.imul(col + 29, 0x27d4eb2d)) >>> 0;
      const spectator = clothing % 9;
      const height = 7 + random() * 5;
      const shoulder = 6.5 + random() * 2.5;
      // Shoulder slope, neck, arms and occlusion replace the rectangular
      // shirt grid while retaining one batched background draw.
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(-0.5, 8);
      ctx.lineTo(0.7, height + 5);
      ctx.lineTo(shoulder, height + 5);
      ctx.lineTo(shoulder + 1, 8);
      ctx.lineTo(shoulder - 1, 6);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Knitted scarf, zippered warmup coat, ribbed jersey and alternate
      // undershirts make adjacent silhouettes read as individuals.
      if (spectator < 3) {
        ctx.fillStyle = "rgba(225,229,233,0.46)";
        if (spectator === 0) {
          ctx.fillRect(1, 8, shoulder, 1.2);
          ctx.fillRect(1, 10, shoulder, 0.7);
        } else {
          ctx.fillRect(shoulder * 0.48, 6, 0.65, height + 1);
          ctx.fillRect(shoulder * 0.65, 8.5, 1.25, 0.7);
        }
      } else if (spectator < 6) {
        ctx.fillStyle = "rgba(8,13,18,0.36)";
        ctx.fillRect(-1, 7.5, 2.8, 3.4);
        ctx.fillRect(shoulder - 0.6, 7.5, 3, 3.4);
        ctx.fillStyle = "rgba(204,212,216,0.3)";
        ctx.fillRect(0.8, 10.7, 1.5, 0.8);
        ctx.fillRect(shoulder - 1.5, 10.7, 1.4, 0.8);
      } else if (spectator === 6) {
        ctx.fillStyle = clothing & 256 ? homeColor : awayColor;
        ctx.fillRect(1.5, 6, shoulder - 1, 2.3);
        ctx.fillRect(shoulder * 0.65, 7, 1.8, 6);
        ctx.fillStyle = "rgba(235,232,220,0.52)";
        ctx.fillRect(shoulder * 0.65, 11.8, 1.8, 0.7);
      }
      ctx.restore();
      ctx.fillStyle = "rgba(0,0,0,0.20)";
      ctx.fillRect(1, height + 2, shoulder - 1, 3);
      ctx.fillStyle = "rgba(19,20,23,0.17)";
      ctx.fillRect(0.8, 9.5, 1.4, height - 3);
      ctx.fillRect(shoulder - 1.1, 9.5, 1.3, height - 3);
      ctx.fillStyle = "rgba(255,245,225,0.12)";
      ctx.fillRect(1.2, 7, shoulder - 1, 1);
      ctx.fillStyle = skin[Math.floor(random() * skin.length)]!;
      ctx.fillRect(3.2, 4.8, 2.6, 2);
      ctx.beginPath();
      ctx.ellipse(4.5, 3.5, 2.7 + random() * 0.5, 3.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hair[Math.floor(random() * hair.length)]!;
      ctx.beginPath();
      ctx.ellipse(4.5, 2, 3, 1.8, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      if (spectator === 5) {
        ctx.fillStyle = clothing & 512 ? "#343c47" : "#9d9c8f";
        ctx.fillRect(1.7, 1.7, 6, 1.25);
        ctx.fillRect(6.6, 2.9, 1.7, 0.45);
      }
      ctx.fillStyle = "rgba(38,25,19,0.28)";
      ctx.fillRect(3.1, 3.4, 0.72, 0.45);
      ctx.fillRect(5.15, 3.4, 0.72, 0.45);
      if ((clothing >>> 12) % 19 === 1) {
        // Scarf stretched overhead: bare forearms, sagging club-coloured cloth.
        // Cream sleeves here used to read as little white goal frames.
        ctx.strokeStyle = skin[(clothing >>> 5) % skin.length]!;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0.4, 8);
        ctx.lineTo(-1.2, -1);
        ctx.moveTo(shoulder, 8);
        ctx.lineTo(10.2, -1);
        ctx.stroke();
        ctx.strokeStyle = clothing & 1024 ? homeColor : shirt;
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(-2, -1.6);
        ctx.quadraticCurveTo(4.5, 0.1, 11, -1.6);
        ctx.stroke();
      }
      if ((clothing >>> 17) % 7 === 0) {
        ctx.strokeStyle = shirt;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(-2, 2);
        ctx.lineTo(-1, -2);
        ctx.stroke();
      }
      // cabeças, braços e bandeiras não ficam regulares como um grid de UI
      if (random() > 0.91) {
        ctx.fillStyle = shirt;
        ctx.fillRect(-1, -6 - random() * 12, 1.5, 11 + random() * 8);
        ctx.fillRect(0, -6 - random() * 12, 9, 5);
      }
      ctx.restore();
    }
  }
  ctx.resetTransform();
  ctx.scale(detail, detail);
  // Horizontal riser shadow stripes and an upper-tier roof-overhang shadow
  // add realistic stadium depth to distant grandstands without extra draws.
  ctx.fillStyle = "rgba(4,8,14,0.42)";
  for (let row = 0; row < rows; row++) {
    ctx.fillRect(0, 13.5 + row * 16, CROWD_ATLAS_WIDTH, 3.5);
  }
  const bands = 14;
  for (let band = 0; band < bands; band++) {
    const t = band / bands;
    const alpha = ((1 - t) * (1 - t) * 0.66).toFixed(3);
    ctx.fillStyle = `rgba(4,9,16,${alpha})`;
    ctx.fillRect(0, band * 16, CROWD_ATLAS_WIDTH, 16);
  }
  // The canvas is reused: leave no scale behind for the next paint.
  ctx.resetTransform();
}
