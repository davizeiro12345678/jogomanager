import type { BowlBlock } from "./bowl-attendance";

const BUCKETS = 96;

/**
 * Finds the seats that deserve the close mesh. Seats are bucketed by distance
 * and whole buckets are kept until the capacity ends, so the returned radius
 * is exact: every seat inside it is in the list and none was cut in half.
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

  select(blocks: readonly BowlBlock[], x: number, y: number, z: number, reach: number) {
    this.count = 0;
    this.radius = 0;
    if (!(reach > 0) || ![x, y, z].every(Number.isFinite)) return this;
    const { counts } = this;
    counts.fill(0);
    const near = blocks.map(({ sphere: { center, radius } }) => {
      const gap = Math.hypot(center.x - x, center.y - y, center.z - z) - radius;
      return gap < reach;
    });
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
          const bucket = Math.floor(Math.sqrt(dx * dx + dy * dy + dz * dz) * scale);
          if (bucket < BUCKETS) use(index, slot, bucket);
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
