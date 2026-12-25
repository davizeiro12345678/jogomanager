import type { Frustum } from "three";
import type { BowlBlock } from "./bowl-attendance";

const BUCKETS = 96;
/** Room for a body at the edge of the picture and for a short dolly move. */
const EDGE = 2.4;
/** Turn, in radians, that the list survives before it has to be made again. */
export const NEAR_SEATS_TURN = 0.06;

/** Whether any part of a stand lies inside the picture. */
export function blockInView({ boxes }: BowlBlock, view: Frustum) {
  for (let i = 0; i < boxes.length; i++) if (view.intersectsBox(boxes[i]!)) return true;
  return false;
}

/**
 * Finds the seats that deserve the close mesh. Seats are bucketed by distance
 * and whole buckets are kept until the capacity ends, so the returned radius
 * is exact: every visible seat inside it is in the list and none was cut in
 * half. Without `view` the seats behind the lens count as visible too.
 * It runs while the lens pans, so it makes no garbage.
 */
export class BowlNearSeats {
  private readonly counts = new Uint32Array(BUCKETS);
  private readonly near: boolean[] = [];
  /** Normal and constant of the four sides of the picture. */
  private readonly sides = new Float64Array(16);
  /** Pairs of block and slot, `count` of them valid. */
  readonly seats: Uint32Array;
  count = 0;
  radius = 0;

  constructor(readonly capacity: number) {
    this.seats = new Uint32Array(capacity * 2);
  }

  select(
    blocks: readonly BowlBlock[],
    x: number,
    y: number,
    z: number,
    reach: number,
    view?: Frustum,
  ) {
    this.count = 0;
    this.radius = 0;
    if (!(reach > 0) || !Number.isFinite(x + y + z)) return this;
    const { counts, sides } = this;
    counts.fill(0);
    for (let i = 0; i < blocks.length; i++) {
      const { center, radius } = blocks[i]!.sphere;
      const gap = Math.hypot(center.x - x, center.y - y, center.z - z) - radius;
      this.near[i] = gap < reach && (!view || blockInView(blocks[i]!, view));
    }
    for (let i = 0; i < 4; i++) {
      const side = view?.planes[i];
      sides[i * 4] = side?.normal.x ?? 0;
      sides[i * 4 + 1] = side?.normal.y ?? 0;
      sides[i * 4 + 2] = side?.normal.z ?? 0;
      sides[i * 4 + 3] = side?.constant ?? Infinity;
    }
    const scale = BUCKETS / reach;
    this.visit(blocks, x, y, z, scale, -1);
    let limit = 0;
    let total = 0;
    while (limit < BUCKETS && total + counts[limit]! <= this.capacity) total += counts[limit++]!;
    this.visit(blocks, x, y, z, scale, limit);
    this.radius = limit / scale;
    return this;
  }

  /** Counts seats per bucket, or lists those below `limit` when there is one. */
  private visit(
    blocks: readonly BowlBlock[],
    x: number,
    y: number,
    z: number,
    scale: number,
    limit: number,
  ) {
    const { near, sides, seats, counts } = this;
    for (let index = 0; index < blocks.length; index++) {
      if (!near[index]) continue;
      const { matrices: m, count } = blocks[index]!;
      for (let slot = 0; slot < count; slot++) {
        const px = m[slot * 16 + 12]!;
        const py = m[slot * 16 + 13]!;
        const pz = m[slot * 16 + 14]!;
        const away = Math.sqrt((px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2);
        const bucket = Math.floor(away * scale);
        if (bucket >= (limit < 0 ? BUCKETS : limit)) continue;
        const slack = -EDGE - away * NEAR_SEATS_TURN;
        let seen = true;
        for (let i = 0; i < 16; i += 4)
          seen &&= sides[i]! * px + sides[i + 1]! * py + sides[i + 2]! * pz + sides[i + 3]! > slack;
        if (!seen) continue;
        if (limit < 0) counts[bucket]!++;
        else {
          seats[this.count * 2] = index;
          seats[this.count * 2 + 1] = slot;
          this.count++;
        }
      }
    }
  }
}
