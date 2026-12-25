import * as THREE from "three";
import {
  BOWL_AISLE_HALF,
  BOWL_ROW_DEPTH,
  BOWL_ROW_RISE,
  bowlAisles,
  bowlCellAlong,
  bowlColumns,
  bowlGapAt,
  bowlSidePoint,
  type BowlColumn,
  type BowlLayout,
} from "./stadium-bowl-layout";
import { MeshWriter, pigment, type ProfilePoint, type Rgb } from "./stadium-mesh-writer";

export interface BowlPalette {
  /** Rails, posts and handrails. */
  steel: string;
  /** Restrained club colour on the balcony edge and the portals. */
  accent: string;
}

type Point = readonly [number, number, number];
const VOID = pigment("#0b0e12");
/** Concrete carries light only; its pigment lives in the textured material. */
const BARE = pigment("#ffffff");
const RAIL_HEIGHT = 0.95;

const at = (column: BowlColumn, offset: number, y: number, along = 0): Point => [
  column.x + column.nx * offset - column.nz * along,
  y,
  column.z + column.nz * offset + column.nx * along,
];
/** Turn that lays a box's width along the row. */
const rowYaw = (column: BowlColumn) => Math.atan2(-column.nx, -column.nz);

export type BowlTerrace = Readonly<{
  concrete: THREE.BufferGeometry;
  /** Club colour, steel and the dark of the portals: no texture. */
  paint: THREE.BufferGeometry;
}>;

/**
 * Treads, risers, balcony, façade, portals, aisle steps and rails of the whole
 * bowl in two opaque meshes. Seats and supporters are instanced on top of them.
 */
export function bowlTerraceGeometry(layout: BowlLayout, palette: BowlPalette): BowlTerrace {
  const writer = new MeshWriter();
  const paint = new MeshWriter();
  const concrete = BARE;
  const steel = pigment(palette.steel);
  const accent = pigment(palette.accent, 0.5);
  const columns = bowlColumns(layout);
  const { rows, lowerRows } = layout;
  const upper = rows[lowerRows];
  const outer = rows[rows.length - 1]!.offset + BOWL_ROW_DEPTH;
  const lowerOuter = rows[lowerRows - 1]!.offset + BOWL_ROW_DEPTH;
  const soffit = upper ? upper.y - 1.25 : 0;

  columns.forEach((a, index) => {
    const b = columns[(index + 1) % columns.length]!;
    const along = a.side < 0 ? 0 : bowlCellAlong(a, b);
    let profile: ProfilePoint[] = [];
    const flush = () => {
      if (profile.length > 1) writer.sweep(a, b, profile, concrete);
      profile = [];
    };
    rows.forEach((row, r) => {
      if (r === lowerRows) flush();
      if (bowlGapAt(layout, a.side, along, r, 0, true)) {
        flush();
        return;
      }
      const base = r === 0 ? 0 : r === lowerRows ? row.y - 0.28 : row.y - BOWL_ROW_RISE;
      if (profile.length === 0) profile.push([row.offset, base, 0.5]);
      profile.push([row.offset, row.y, 0.86], [row.offset + BOWL_ROW_DEPTH, row.y, 0.66]);
    });
    flush();
    const last = rows[rows.length - 1]!.y;
    if (upper) {
      // Underside of the balcony, seen from the pitch, then its coloured edge.
      writer.sweep(
        a,
        b,
        [
          [lowerOuter, soffit, 0.2],
          [upper.offset, soffit, 0.34],
          [upper.offset, soffit + 0.22, 0.6],
        ],
        concrete,
      );
      paint.sweep(
        a,
        b,
        [
          [upper.offset - 0.06, soffit + 0.22, 0.75],
          [upper.offset - 0.06, upper.y - 0.28, 1],
          [upper.offset, upper.y - 0.28, 1],
        ],
        accent,
      );
      writer.sweep(
        a,
        b,
        [
          [lowerOuter, rows[lowerRows - 1]!.y, 0.42],
          [lowerOuter, soffit, 0.16],
        ],
        concrete,
      );
    }
    // Rear parapet and outside wall close the bowl for exterior cameras.
    writer.sweep(
      a,
      b,
      [
        [outer, last, 0.6],
        [outer, last + 1.15, 0.86],
        [outer + 0.3, last + 1.15, 1],
        [outer + 0.3, 0, 0.55],
      ],
      concrete,
    );
    for (const row of upper ? [rows[0]!, upper] : [rows[0]!]) {
      if (row === rows[0] && bowlGapAt(layout, a.side, along, 0, 0, true)) continue;
      const offset = row.offset + 0.05;
      for (const height of [RAIL_HEIGHT, RAIL_HEIGHT * 0.52])
        paint.tube(
          at(a, offset, row.y + height),
          at(b, offset, row.y + height),
          height === RAIL_HEIGHT ? 0.035 : 0.018,
          steel,
          1,
          height === RAIL_HEIGHT ? 6 : 4,
        );
      const span = Math.hypot(b.x - a.x, b.z - a.z);
      const posts = Math.max(1, Math.round(span / 2.2));
      for (let post = 0; post < posts; post++) {
        const t = post / posts;
        const x = a.x + (b.x - a.x) * t + a.nx * offset;
        const z = a.z + (b.z - a.z) * t + a.nz * offset;
        paint.box([x, row.y + RAIL_HEIGHT / 2, z], [0.05, RAIL_HEIGHT, 0.05], rowYaw(a), steel);
      }
    }
  });

  for (const gap of layout.gaps)
    if (gap.open) writePortal(writer, paint, layout, gap, accent, steel);

  for (const aisle of bowlAisles()) {
    rows.forEach((row, r) => {
      if (r === 0 || r === lowerRows) return;
      // One half step per riser: the pitch of a real stair, two steps a row.
      writer.box(
        at(aisle, row.offset - BOWL_ROW_DEPTH / 4, row.y - BOWL_ROW_RISE * 0.75),
        [BOWL_AISLE_HALF * 2, BOWL_ROW_RISE / 2, BOWL_ROW_DEPTH / 2],
        rowYaw(aisle),
        concrete,
        1.08,
      );
      const end = rows[r + 1];
      if (r % 3 !== 1 || !end || end.tier !== row.tier) return;
      const foot = at(aisle, row.offset + 0.3, row.y);
      const head = at(aisle, end.offset + 0.3, end.y);
      const lift = (point: Point): Point => [point[0], point[1] + RAIL_HEIGHT, point[2]];
      paint.tube(lift(foot), lift(head), 0.028, steel, 1, 5);
      paint.tube(foot, lift(foot), 0.022, steel, 0.85, 4);
      paint.tube(head, lift(head), 0.022, steel, 0.85, 4);
    });
  }
  return {
    concrete: writer.build("stadium-bowl-concrete"),
    paint: paint.build("stadium-bowl-paint"),
  };
}

/** Metres of balcony that one print of the ribbon covers. */
const RIBBON_PRINT = 32;

/** The band of screens along the balcony edge; a single terrace has none. */
export function bowlRibbonGeometry(layout: BowlLayout): THREE.BufferGeometry | null {
  const upper = layout.rows[layout.lowerRows];
  if (!upper) return null;
  const columns = bowlColumns(layout);
  const cells = columns.length;
  const edge = columns.map((column) => at(column, upper.offset - 0.1, 0));
  // Measured where it hangs: around a corner that is longer than the front rail.
  const walked = [0];
  for (let i = 0; i < cells; i++) {
    const [a, b] = [edge[i]!, edge[(i + 1) % cells]!];
    walked.push(walked[i]! + Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  const length = walked[cells]!;
  const prints = Math.round(length / RIBBON_PRINT);
  const band = new THREE.PlaneGeometry(1, 1, cells, 1);
  const position = band.getAttribute("position");
  const uv = band.getAttribute("uv");
  for (let i = 0; i <= cells; i++) {
    const [x, , z] = edge[i % cells]!;
    // The plane writes its upper edge first.
    for (const low of [0, 1]) {
      const vertex = low * (cells + 1) + i;
      position.setXYZ(vertex, x, upper.y - 0.26 - low, z);
      uv.setX(vertex, (walked[i]! / length) * prints);
    }
  }
  return band;
}

/** A real opening: floor, two cheeks, a dark mouth and a lintel with depth. */
function writePortal(
  writer: MeshWriter,
  paint: MeshWriter,
  layout: BowlLayout,
  gap: BowlLayout["gaps"][number],
  accent: Rgb,
  steel: Rgb,
) {
  const concrete = BARE;
  const middle = bowlSidePoint(gap.side, gap.at);
  const first = layout.rows[gap.from]!;
  const back = layout.rows[gap.to]!;
  const floor = gap.from === 0 ? 0.02 : first.y - BOWL_ROW_RISE;
  const near = first.offset;
  const far = back.offset + BOWL_ROW_DEPTH;
  const top = back.y;
  // `along` grows towards the viewer's left when facing the stand.
  const left = gap.half;
  const p = (offset: number, y: number, along: number) => at(middle, offset, y, along);
  writer.quad(
    p(near, floor, -left),
    p(near, floor, left),
    p(far, floor, left),
    p(far, floor, -left),
    concrete,
    0.7,
    0.3,
  );
  // The players' tunnel goes on: `Tunnel` builds its lit walls behind here.
  if (gap.kind !== "tunnel")
    paint.quad(
      p(far, floor, -left),
      p(far, floor, left),
      p(far, top, left),
      p(far, top, -left),
      VOID,
      1,
      0.6,
    );
  for (const side of [-1, 1] as const) {
    const s = side * left;
    // One panel per row: a straight top edge left the sky showing under the steps.
    for (const row of layout.rows.slice(gap.from, gap.to + 1)) {
      const end = row.offset + BOWL_ROW_DEPTH;
      const cheek: [Point, Point, Point, Point] = [
        p(row.offset, floor, s),
        p(end, floor, s),
        p(end, row.y, s),
        p(row.offset, row.y, s),
      ];
      if (side > 0) cheek.reverse();
      writer.quad(...cheek, concrete, 0.55, 0.8);
    }
    paint.box(p(near + 0.12, first.y + 0.45, s), [0.16, 0.9, 0.3], rowYaw(middle), accent, 0.9);
  }
  paint.box(
    p(far - 0.2, top + 0.12, 0),
    [left * 2 + 0.5, 0.42, 0.5],
    rowYaw(middle),
    accent,
    1,
    true,
  );
  // Guardrail around the opening: down both cheeks and across the lintel.
  if (gap.from === 0) return;
  for (const height of [RAIL_HEIGHT, RAIL_HEIGHT * 0.52]) {
    const corners = [-left, left].map((s) => p(far, top + 0.1 + height, s)) as [Point, Point];
    paint.tube(corners[0], corners[1], 0.03, steel, 1, 4);
    corners.forEach((corner, i) =>
      paint.tube(p(near, first.y + height, i ? left : -left), corner, 0.03, steel, 1, 4),
    );
  }
}
