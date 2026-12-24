import * as THREE from "three";
import { SUPPORTER_ORIGIN } from "./bowl-supporter-geometry";
import { bowlSeatTaken, type BowlSeats } from "./stadium-bowl-layout";
import { crowdSeatVariation } from "./stadium-visual-calibration";

/** One culled draw: every chair of one stretch of the bowl. */
export interface BowlBlock {
  count: number;
  matrices: Float32Array;
  /** Shirt colour in rgb. */
  shirts: Float32Array;
  /** Skin in rgb; a negative red marks an empty chair. */
  skins: Float32Array;
  /** Two stable random numbers per seat: build and height. */
  styles: Float32Array;
  /** Chair shell colour in rgb. */
  chairs: Float32Array;
  sphere: THREE.Sphere;
  /** Tight bounds for culling, a few rows and metres each: one sphere, or one
   * box, around a sloped stand reaches the pitch and is never out of view. */
  boxes: THREE.Box3[];
}

const NEUTRAL = ["#d8d8d8", "#8fa3b8", "#42506b", "#e0c07a", "#b8c4cf", "#6c7a8c", "#23272e"];
const SKIN = ["#e8b98f", "#d19b6d", "#a9713f", "#7a4b26", "#f2cfa8", "#5c3418"];
const SECTORS = 14;

/**
 * Who sits where. Supporters gather in blocks as in a real ground: organised
 * home sectors, one away corner and mixed neutral stands, with a minority of
 * other shirts everywhere. Pure and seeded by the seat, so it never changes
 * between frames, replays or devices.
 */
export function bowlAttendance(
  seats: BowlSeats,
  homeColor: string,
  awayColor: string,
  share: number,
): BowlBlock[] {
  const home = new THREE.Color(homeColor);
  const homeAlt = home.clone().offsetHSL(0, -0.1, 0.14);
  const away = new THREE.Color(awayColor);
  const neutral = NEUTRAL.map((color) => new THREE.Color(color));
  const skins = SKIN.map((color) => new THREE.Color(color));
  const homeDeep = home.clone().multiplyScalar(0.55);
  const paper = new THREE.Color("#ecebe6");
  // Sun-worn plastic: darker and greyer than the shirts that fill it.
  const shell = home.clone().multiplyScalar(0.62).lerp(new THREE.Color("#59626b"), 0.34);
  const shellAlt = shell.clone().lerp(new THREE.Color("#c9ced2"), 0.6);
  // Long stands are two draws, so half of each leaves with the camera's turn.
  const blockOf = (seat: number) => {
    const block = seats.blocks[seat]!;
    return (block === 0 || block === 2) && seats.positions[seat * 3]! > 0
      ? block === 0
        ? 8
        : 9
      : block;
  };
  const counts = new Array<number>(10).fill(0);
  for (let seat = 0; seat < seats.count; seat++) counts[blockOf(seat)]!++;
  const blocks: BowlBlock[] = counts.map((count) => ({
    count,
    matrices: new Float32Array(count * 16),
    shirts: new Float32Array(count * 3),
    skins: new Float32Array(count * 3),
    styles: new Float32Array(count * 2),
    chairs: new Float32Array(count * 3),
    sphere: new THREE.Sphere(),
    boxes: [],
  }));
  const cursor = new Array<number>(10).fill(0);
  const point = new THREE.Vector3();
  for (let seat = 0; seat < seats.count; seat++) {
    const target = blockOf(seat);
    const block = blocks[target]!;
    const slot = cursor[target]!++;
    const x = seats.positions[seat * 3]!;
    const y = seats.positions[seat * 3 + 1]!;
    const z = seats.positions[seat * 3 + 2]!;
    const yaw = seats.yaws[seat]!;
    const row = seats.rows[seat]!;
    const stand = seats.stands[seat]!;
    const variation = crowdSeatVariation(seat, row, stand, 3);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    block.matrices.set(
      [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, x, y + SUPPORTER_ORIGIN, z, 1],
      slot * 16,
    );
    const cell = (row >> 2) * 8 + Math.floor(seats.along[seat]! * 7.99);
    (block.boxes[cell] ??= new THREE.Box3()).expandByPoint(point.set(x, y, z));

    const second = crowdSeatVariation(seat, row, stand, 11);
    // Groups mingle at their edges: blocks never meet along a ruled line.
    const along = seats.along[seat]! + (second.offset - 0.5) * 0.045;
    const sector = Math.max(0, Math.min(SECTORS - 1, Math.floor(along * SECTORS)));
    const turn = (sector + (stand === 2 ? 0 : 7)) % SECTORS;
    let faction: "home" | "away" | "mixed";
    if (stand === 1) faction = "home";
    else if (stand === 3) faction = sector >= 9 ? "away" : sector < 3 ? "home" : "mixed";
    else faction = turn < 5 || turn === 10 ? "home" : turn >= 12 ? "away" : "mixed";
    const everyday = neutral[Math.floor(variation.offset * neutral.length) % neutral.length]!;
    const loyal = second.shade < 0.2 ? homeDeep : second.shade < 0.34 ? homeAlt : home;
    let mixed: THREE.Color;
    if (faction === "home") mixed = variation.shirt < 0.36 ? everyday : loyal;
    else if (faction === "away") mixed = variation.shirt < 0.3 ? everyday : away;
    else mixed = variation.shirt < 0.3 ? loyal : everyday;
    // Card mosaic: chevrons held up by the lower tier behind the home goal.
    const mosaic = stand === 1 && row < 9 && Math.abs(seats.along[seat]! - 0.5) < 0.24;
    if (mosaic && variation.shirt > 0.06) {
      const band = Math.floor((row + Math.abs(seats.along[seat]! - 0.5) * 48) / 2.6) % 3;
      mixed = band === 0 ? home : band === 1 ? paper : homeDeep;
    }
    const light = 0.74 + variation.shade * 0.38;
    block.shirts.set([mixed.r * light, mixed.g * light, mixed.b * light], slot * 3);
    const taken = bowlSeatTaken(seat, row, stand, share);
    const skin = skins[variation.skin % skins.length]!;
    block.skins.set(taken ? [skin.r, skin.g, skin.b] : [-1, 0, 0], slot * 3);
    block.styles.set([variation.shade, second.offset], slot * 2);
    // A pale stripe of chairs every sixth sector breaks up empty stands.
    const pale = sector % 6 === 2 ? shellAlt : shell;
    const wear = 0.86 + second.shade * 0.2;
    block.chairs.set([pale.r * wear, pale.g * wear, pale.b * wear], slot * 3);
  }
  return blocks.filter((block) => {
    const whole = new THREE.Box3();
    block.boxes = Object.values(block.boxes);
    for (const box of block.boxes) {
      // Room for a raised arm and a jumping supporter.
      box.max.y += 2.6;
      whole.union(box.expandByVector(point.set(0.9, 0.2, 0.9)));
    }
    whole.getBoundingSphere(block.sphere);
    return block.count > 0;
  });
}
