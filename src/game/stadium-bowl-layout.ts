import { FIELD_X, FIELD_Z } from "./sim-rules";
import { crowdSeatVariation } from "./stadium-visual-calibration";

/**
 * Plan of the modelled bowl: a rounded rectangle whose rows are 0.75 m deep.
 * It fills the envelope of the older boxed terraces, so cameras, boards, masts
 * and the roof line keep their places while the four corners become seating.
 */
const CORNER_X = FIELD_X + 2;
const CORNER_Z = FIELD_Z - 1;
const CORNER_RADIUS = 7.25;
const CORNER_SEGMENTS = 10;
/** Front rail of the first row on both axes, and the radius of its corners. */
export const BOWL_FRONT = {
  x: CORNER_X + CORNER_RADIUS,
  z: CORNER_Z + CORNER_RADIUS,
  radius: CORNER_RADIUS,
};
export const BOWL_ROW_DEPTH = 0.75;
export const BOWL_ROW_RISE = 0.725;
const BOWL_BASE = 2;
export const BOWL_AISLE_HALF = 0.55;
const SEAT_PITCH = 0.56;

/** Straight sides: 0 far (-z), 1 right (+x), 2 near (+z), 3 left (-x). */
export type BowlSide = 0 | 1 | 2 | 3;
export type BowlRow = Readonly<{ offset: number; y: number; tier: 0 | 1 }>;
/** An opening in the terrace. `open` cuts concrete; the rest only drops seats. */
export type BowlGap = Readonly<{
  side: BowlSide;
  at: number;
  half: number;
  from: number;
  to: number;
  open: boolean;
  kind: "vomitory" | "tunnel" | "platform";
}>;
/** One radial line of the plan: a point on the front edge and its outward normal. */
export type BowlColumn = Readonly<{
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Metres walked along the front edge, for texture coordinates. */
  s: number;
  /** Straight side of the cell that starts here, or -1 inside a corner. */
  side: BowlSide | -1;
}>;
export type BowlLayout = Readonly<{
  rows: readonly BowlRow[];
  lowerRows: number;
  maxOffset: number;
  topY: number;
  roofY: number;
  gaps: readonly BowlGap[];
}>;

const LONG_AISLES = [-49, -35, -21, -7, 7, 21, 35, 49];
const END_AISLES = [-24, -8, 8, 24];

export function bowlLayout(ringCount: number): BowlLayout {
  const rings = Number.isFinite(ringCount) ? Math.max(3, Math.min(16, Math.floor(ringCount))) : 3;
  const rows: BowlRow[] = [];
  // Small grounds keep one terrace. Larger ones hang a balcony two rows forward.
  const twoTiers = rings >= 9;
  const lowerRows = twoTiers ? rings : rings * 2;
  for (let row = 0; row < lowerRows; row++)
    rows.push({ offset: row * BOWL_ROW_DEPTH, y: BOWL_BASE + row * BOWL_ROW_RISE, tier: 0 });
  if (twoTiers) {
    const start = (rings - 2) * BOWL_ROW_DEPTH;
    const base = BOWL_BASE + (rings - 1) * BOWL_ROW_RISE + 2.15;
    for (let row = 0; row < rings + 2; row++)
      rows.push({ offset: start + row * BOWL_ROW_DEPTH, y: base + row * BOWL_ROW_RISE, tier: 1 });
  }
  const portal = Math.max(3, Math.floor(lowerRows * 0.42));
  const upper = lowerRows + 4;
  const vomitory = (side: BowlSide, at: number, from: number): BowlGap => ({
    side,
    at,
    half: 1.25,
    from,
    to: from + 2,
    open: true,
    kind: "vomitory",
  });
  const gaps: BowlGap[] = [
    { side: 0, at: 0, half: 3.75, from: 0, to: 2, open: true, kind: "tunnel" },
  ];
  for (const side of [0, 2] as const)
    for (const at of [-42, -14, 14, 42]) {
      gaps.push(vomitory(side, at, portal));
      if (twoTiers) gaps.push(vomitory(side, at, upper));
    }
  for (const side of [1, 3] as const)
    for (const at of [-16, 16]) {
      gaps.push(vomitory(side, at, portal));
      if (twoTiers) gaps.push(vomitory(side, at, upper));
    }
  const platform = (side: BowlSide, at: number): BowlGap => ({
    side,
    at,
    half: 1.3,
    from: 0,
    to: 1,
    open: false,
    kind: "platform",
  });
  gaps.push(platform(2, -28), platform(2, 0), platform(2, 28), platform(1, 0), platform(3, 0));
  return {
    rows,
    lowerRows,
    maxOffset: rings * 1.5,
    topY: rows[rows.length - 1]!.y,
    roofY: 9 + rings * 1.45,
    gaps,
  };
}

/** Height of the highest tread that lies `offset` metres behind the front rail. */
export function bowlHeightAt(ringCount: number, offset: number): number {
  let height = BOWL_BASE;
  for (const row of bowlLayout(ringCount).rows)
    if (row.offset <= offset) height = Math.max(height, row.y);
  return height;
}

/** Point of a straight side, `along` being world x on long sides and z on ends. */
export function bowlSidePoint(side: BowlSide, along: number): BowlColumn {
  if (side === 0 || side === 2) {
    const nz = side === 0 ? -1 : 1;
    return { x: along, z: nz * (CORNER_Z + CORNER_RADIUS), nx: 0, nz, s: along, side };
  }
  const nx = side === 1 ? 1 : -1;
  return { x: nx * (CORNER_X + CORNER_RADIUS), z: along, nx, nz: 0, s: along, side };
}

function cornerPoint(corner: number, turn: number): BowlColumn {
  // Corners follow the far, right, near and left sides in that order.
  const angle = -Math.PI / 2 + corner * (Math.PI / 2) + turn * (Math.PI / 2);
  const nx = Math.cos(angle);
  const nz = Math.sin(angle);
  const cx = corner < 2 ? CORNER_X : -CORNER_X;
  const cz = corner === 0 || corner === 3 ? -CORNER_Z : CORNER_Z;
  return { x: cx + CORNER_RADIUS * nx, z: cz + CORNER_RADIUS * nz, nx, nz, s: 0, side: -1 };
}

/** Radial lines around the bowl, cut wherever an opening starts or ends. */
export function bowlColumns(layout: BowlLayout): BowlColumn[] {
  const columns: BowlColumn[] = [];
  let walked = 0;
  const add = (point: BowlColumn, side: BowlSide | -1) => {
    const last = columns[columns.length - 1];
    if (last) walked += Math.hypot(point.x - last.x, point.z - last.z);
    columns.push({ ...point, s: walked, side });
  };
  for (const side of [0, 1, 2, 3] as const) {
    const half = side === 0 || side === 2 ? CORNER_X : CORNER_Z;
    // Far and right run with their axis, near and left run against it.
    const sign = side === 0 || side === 1 ? 1 : -1;
    const cuts = [-half, half];
    for (const gap of layout.gaps)
      if (gap.open && gap.side === side) cuts.push(gap.at - gap.half, gap.at + gap.half);
    // A cut every few metres also gives vertex shading room to vary.
    for (let along = -half + 9; along < half - 4; along += 9) cuts.push(along);
    cuts.sort((a, b) => a - b);
    const unique = cuts.filter((value, index) => index === 0 || value - cuts[index - 1]! > 0.05);
    if (sign < 0) unique.reverse();
    // The next corner supplies the closing column.
    unique.pop();
    for (const along of unique) add(bowlSidePoint(side, along), side);
    for (let step = 0; step < CORNER_SEGMENTS; step++)
      add(cornerPoint(side, step / CORNER_SEGMENTS), -1);
  }
  return columns;
}

/** Middle of the cell between two columns, in the straight side's own axis. */
export function bowlCellAlong(a: BowlColumn, b: BowlColumn) {
  return a.side === 0 || a.side === 2 ? (a.x + b.x) / 2 : (a.z + b.z) / 2;
}

export function bowlGapAt(
  layout: BowlLayout,
  side: BowlSide | -1,
  along: number,
  row: number,
  margin = 0,
  openOnly = false,
): BowlGap | undefined {
  if (side < 0) return undefined;
  return layout.gaps.find(
    (gap) =>
      gap.side === side &&
      row >= gap.from &&
      row <= gap.to &&
      Math.abs(along - gap.at) < gap.half + margin &&
      (gap.open || !openOnly),
  );
}

/** Stair corridors, as radial lines. Each corner has one on its diagonal. */
export function bowlAisles(): BowlColumn[] {
  const aisles: BowlColumn[] = [];
  for (const side of [0, 1, 2, 3] as const) {
    for (const at of side % 2 === 0 ? LONG_AISLES : END_AISLES)
      aisles.push(bowlSidePoint(side, at));
    aisles.push(cornerPoint(side, 0.5));
  }
  return aisles;
}

export type BowlSeats = Readonly<{
  count: number;
  /** x, tread height and z of the seat centre. */
  positions: Float32Array;
  /** Turn that makes local +Z face the pitch. */
  yaws: Float32Array;
  rows: Uint8Array;
  /** 0-3 straight sides, 4-7 corners: one culled draw each. */
  blocks: Uint8Array;
  /** Straight side whose sector colours the seat follows, corners included. */
  stands: Uint8Array;
  /** 0-1 along that side. */
  along: Float32Array;
}>;

/** Every chair of the bowl, aisles, portals and platforms already left free. */
export function bowlSeats(layout: BowlLayout): BowlSeats {
  const positions: number[] = [];
  const yaws: number[] = [];
  const rowIds: number[] = [];
  const blocks: number[] = [];
  const stands: number[] = [];
  const along: number[] = [];
  const push = (
    point: BowlColumn,
    offset: number,
    row: number,
    block: number,
    stand: number,
    t: number,
  ) => {
    positions.push(point.x + point.nx * offset, layout.rows[row]!.y, point.z + point.nz * offset);
    yaws.push(Math.atan2(-point.nx, -point.nz));
    rowIds.push(row);
    blocks.push(block);
    stands.push(stand);
    along.push(t);
  };
  layout.rows.forEach((row, index) => {
    const offset = row.offset + BOWL_ROW_DEPTH / 2;
    for (const side of [0, 1, 2, 3] as const) {
      const half = side % 2 === 0 ? CORNER_X : CORNER_Z;
      const aisles = side % 2 === 0 ? LONG_AISLES : END_AISLES;
      const seats = Math.floor((half * 2) / SEAT_PITCH);
      for (let seat = 0; seat < seats; seat++) {
        const at = (seat + 0.5 - seats / 2) * SEAT_PITCH;
        if (aisles.some((aisle) => Math.abs(at - aisle) < BOWL_AISLE_HALF + 0.27)) continue;
        if (bowlGapAt(layout, side, at, index, 0.42)) continue;
        push(bowlSidePoint(side, at), offset, index, side, side, 0.5 + (0.86 * at) / (half * 2));
      }
      const radius = CORNER_RADIUS + offset;
      const arc = Math.floor((radius * Math.PI) / 2 / SEAT_PITCH);
      for (let seat = 0; seat < arc; seat++) {
        const turn = (seat + 0.5) / arc;
        if (Math.abs(turn - 0.5) * radius * (Math.PI / 2) < BOWL_AISLE_HALF + 0.27) continue;
        // Half of a corner continues the stand before it, half the one after.
        const after = turn > 0.5;
        const stand = after ? (side + 1) % 4 : side;
        const edge = 0.07 * (after ? 2 * turn - 1 : 1 - 2 * turn);
        const highEnd = after ? stand === 2 || stand === 3 : stand === 0 || stand === 1;
        push(
          cornerPoint(side, turn),
          offset,
          index,
          4 + side,
          stand,
          highEnd ? 0.93 + 0.07 - edge : edge,
        );
      }
    }
  });
  return {
    count: rowIds.length,
    positions: Float32Array.from(positions),
    yaws: Float32Array.from(yaws),
    rows: Uint8Array.from(rowIds),
    blocks: Uint8Array.from(blocks),
    stands: Uint8Array.from(stands),
    along: Float32Array.from(along),
  };
}

/** Deterministic attendance: the same chairs stay empty in every frame. */
export function bowlSeatTaken(seat: number, row: number, block: number, share: number) {
  const variation = crowdSeatVariation(seat, row, block, 7);
  return variation.offset < share;
}

/** Centre and size of a box that repeats on both long sides of the pitch. */
export type SideBox = Readonly<{ y: number; z: number; height: number; depth: number }>;

/** The canopy over the long sides and the lit strip under its front edge. */
export function roofCanopyBoxes(rings: number): { slab: SideBox; strip: SideBox } {
  const y = 7 + rings * 1.45;
  const z = FIELD_Z + 11 + rings * 1.5;
  return {
    slab: { y, z, height: 0.28, depth: 5.8 },
    strip: { y: y - 0.16, z: z - 2.55, height: 0.08, depth: 0.08 },
  };
}

/** The balcony of a two-tier bowl fills the old place of the press boxes. There
 * they stand lower, behind its last row and behind the lit edge of the roof. */
export function pressBox(rings: number, modelled: boolean): SideBox {
  const bowl = modelled ? bowlLayout(rings) : null;
  return bowl?.rows.some((row) => row.tier === 1)
    ? { y: bowl.topY + 1.5, z: FIELD_Z + 10.3 + bowl.maxOffset, height: 2.2, depth: 2.34 }
    : { y: 0.8 + rings * 1.45, z: FIELD_Z + 5 + rings * 1.5, height: 3, depth: 3.2 };
}
