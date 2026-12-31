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
  /** Chair shell colour in rgb; a negative red marks a printed club shirt. */
  chairs: Float32Array;
  sphere: THREE.Sphere;
  /** Tight bounds for culling, a few rows and metres each: one sphere, or one
   * box, around a sloped stand reaches the pitch and is never out of view. */
  boxes: THREE.Box3[];
}

/** Everyday clothes in a crowd are dark and dull; white and tan are the few. */
const EVERYDAY = [
  "#2b3038",
  "#3e4959",
  "#4a4f55",
  "#5b6670",
  "#364761",
  "#665849",
  "#84898c",
  "#b9b7b0",
];
const SKIN = ["#e8b98f", "#d19b6d", "#a9713f", "#7a4b26", "#f2cfa8", "#5c3418"];
const SECTORS = 14;
const CARD_REACH = 0.24;

/** Dyed cotton under a jacket or in a fold is never the pure colour of a logo. */
function cloth(color: THREE.Color, dull: number, light: number) {
  const grey = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  return color
    .clone()
    .lerp(new THREE.Color(grey, grey, grey), dull)
    .multiplyScalar(light);
}

/** Colour of a club as cotton: white cloth never sends back all the light. */
function dyed(color: string) {
  const club = new THREE.Color(color);
  const light = club.r * 0.2126 + club.g * 0.7152 + club.b * 0.0722;
  return club.multiplyScalar(Math.min(1, 0.62 / Math.max(light, 1e-3)));
}

/** The visitors' corner: left end of the ground, far from the main camera. */
export function awayCorner(stand: number, along: number) {
  return stand === 3 ? along < 0.24 : stand === 0 && along < 0.085;
}

/**
 * Shirt of one supporter. Friends come in groups of a few seats and rows, so
 * the club colour spreads in patches; a draw per person looked like confetti.
 */
export function crowdWardrobe(homeColor: string, awayColor: string) {
  const shirts = (club: THREE.Color) => [
    cloth(club, 0.12, 0.96),
    cloth(club, 0.16, 0.85),
    cloth(club, 0.22, 0.72),
    cloth(club, 0.32, 0.52),
  ];
  const clubs = [shirts(dyed(homeColor)), shirts(dyed(awayColor))];
  // The two freshest shades are this season's shirt, with the print of the kit.
  const printed = new Set(clubs.flatMap((club) => club.slice(0, 2)));
  const everyday = EVERYDAY.map((color) => new THREE.Color(color));
  const shirtOf = (seat: number, row: number, stand: number, along: number): THREE.Color => {
    const own = crowdSeatVariation(seat, row, stand, 3);
    const pair = row >> 1;
    const width = stand % 2 ? 26 : 44;
    const drift = crowdSeatVariation(pair, 0, stand, 5).offset;
    const group = crowdSeatVariation(Math.floor(along * width + drift), pair, stand, 19);
    const visitor = awayCorner(stand, along + (own.offset - 0.5) * 0.012);
    // Organised home blocks behind the goal and at both halves of the long sides.
    const sector = Math.floor(along * SECTORS);
    const loyal =
      visitor || stand === 1 ? 0.95 : sector % 5 === 1 ? 0.92 : sector % 7 === 4 ? 0.42 : 0.72;
    const roll = own.shade < 0.32 ? own.shirt : group.shirt;
    return roll < loyal
      ? clubs[visitor ? 1 : 0]![Math.floor(own.offset * 3.99)]!
      : everyday[Math.floor(own.offset * 7.99)]!;
  };
  return { shirtOf, printed };
}

/**
 * Who sits where, chairs included. Pure and seeded by the seat, so it never
 * changes between frames, replays or devices.
 */
export function bowlAttendance(
  seats: BowlSeats,
  homeColor: string,
  awayColor: string,
  share: number,
  /** Letters of the mosaic, the ink that reads on the club's colour and the rows they fill. */
  letters?: { ink: string; rows: number; at: (along: number, row: number) => boolean } | null,
): BowlBlock[] {
  const home = new THREE.Color(homeColor);
  const { shirtOf, printed } = crowdWardrobe(homeColor, awayColor);
  const skins = SKIN.map((color) => new THREE.Color(color));
  const card = cloth(dyed(homeColor), 0.08, 0.92);
  const inked = new THREE.Color(letters?.ink ?? "#ffffff").multiplyScalar(0.86);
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
    const along = seats.along[seat]!;
    const sector = Math.max(0, Math.min(SECTORS - 1, Math.floor(along * SECTORS)));
    let shirt = shirtOf(seat, row, stand, along);
    // Card mosaic: the club's letters, held up by the lower tier behind the goal.
    if (stand === 1 && row < (letters?.rows ?? 9) && Math.abs(along - 0.5) < CARD_REACH)
      if (variation.shirt > 0.05) shirt = letters?.at(z, row) ? inked : card;
    const light = 0.84 + variation.shade * 0.28;
    block.shirts.set([shirt.r * light, shirt.g * light, shirt.b * light], slot * 3);
    const taken = bowlSeatTaken(seat, row, stand, share);
    const skin = skins[variation.skin % skins.length]!;
    block.skins.set(taken ? [skin.r * 0.8, skin.g * 0.78, skin.b * 0.76] : [-1, 0, 0], slot * 3);
    block.styles.set([variation.shade, second.offset], slot * 2);
    // A pale stripe of chairs every sixth sector breaks up empty stands.
    const pale = sector % 6 === 2 ? shellAlt : shell;
    const wear = 0.86 + second.shade * 0.2;
    const print = printed.has(shirt) ? -1 : 1;
    block.chairs.set([(pale.r * wear + 1e-3) * print, pale.g * wear, pale.b * wear], slot * 3);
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
