import type { Frustum } from "three";
import type { BowlBlock } from "./bowl-attendance";

const BUCKETS = 96;
/** Room for a body at the edge of the picture and for a short dolly move. */
const EDGE = 2.4;
/** Turn, in radians, that the list survives before it has to be made again. */
export const NEAR_SEATS_TURN = 0.06;

/**
 * Finds the seats that deserve the close mesh. Seats are bucketed by distance
 * and whole buckets are kept until the capacity ends, so the returned radius
 * is exact: every visible seat inside it is in the list and none was cut in
 * half. Without `view` the seats behind the lens count as visible too.
 */
export class BowlNearSeats {
  private readonly counts = new Uint32Array(BUCKETS);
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
    if (!(reach > 0) || ![x, y, z].every(Number.isFinite)) return this;
    const { counts } = this;
    counts.fill(0);
    const near = blocks.map(({ sphere: { center, radius }, boxes }) => {
      const gap = Math.hypot(center.x - x, center.y - y, center.z - z) - radius;
      return gap < reach && (!view || boxes.some((box) => view.intersectsBox(box)));
    });
    // The four sides of the picture; near and far planes add nothing here.
    const sides = view ? view.planes.slice(0, 4) : [];
    const scale = BUCKETS / reach;
    const visit = (use: (block: number, slot: number, bucket: number) => void) =>
      blocks.forEach((block, index) => {
        if (!near[index]) return;
        const m = block.matrices;
        for (let slot = 0; slot < block.count; slot++) {
          const o = slot * 16 + 12;
          const dx = m[o]! - x;
          const dy = m[o + 1]! - y;
          const dz = m[o + 2]! - z;
          const away = Math.sqrt(dx * dx + dy * dy + dz * dz);
          const bucket = Math.floor(away * scale);
          if (bucket >= BUCKETS) continue;
          const slack = -EDGE - away * NEAR_SEATS_TURN;
          let seen = true;
          for (const { normal: n, constant } of sides)
            seen &&= n.x * m[o]! + n.y * m[o + 1]! + n.z * m[o + 2]! + constant > slack;
          if (seen) use(index, slot, bucket);
        }
      });
    visit((_, __, bucket) => counts[bucket]!++);
    let limit = 0;
    let total = 0;
    while (limit < BUCKETS && total + counts[limit]! <= this.capacity) total += counts[limit++]!;
    visit((block, slot, bucket) => {
      if (bucket >= limit) return;
      this.seats[this.count * 2] = block;
      this.seats[this.count * 2 + 1] = slot;
      this.count++;
    });
    this.radius = limit / scale;
    return this;
  }
}
