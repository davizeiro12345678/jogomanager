/** Presentation-only deterministic variation. No shared simulation RNG. */
function mix(value: number): number {
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
export function crowdSeatVariation(seat: number, row: number, side: number, stand: number) {
  const key =
    Math.imul(seat + 1, 0x9e3779b1) ^
    Math.imul(row + 1, 0x85ebca77) ^
    Math.imul(side + 2, 0xc2b2ae3d) ^
    Math.imul(stand + 1, 0x27d4eb2f);
  return {
    shirt: mix(key),
    skin: Math.floor(mix(key ^ 0x35a4f123) * 6),
    offset: mix(key ^ 0x16c2f8b9),
    shade: mix(key ^ 0x4bf725a1),
  };
}
export function broadcastFraming(bx: number, bz: number, nearGoal: number, height: number) {
  const close = Math.max(0, Math.min(1, nearGoal));
  return {
    px: bx * 0.8,
    py: 29 - close * 4,
    pz: 60 - close * 6,
    lx: bx * 0.86,
    ly: 1.1 + Math.min(2.4, Math.max(0, height) * 0.5),
    lz: bz * 0.83,
    // A television main camera frames about half the pitch; the wider lens left
    // each athlete under fifty pixels tall at 1080p.
    fov: 35 - close * 3,
  };
}
export function turfOptics(wet: number) {
  const w = Math.max(0, Math.min(1, Number.isFinite(wet) ? wet : 0));
  return { environment: 0.24 + w * 0.12, roughness: 0.96 - w * 0.17 };
}

/** Home supporters fill the distant crowd atlas in patches of a few seats up to
 * the visitors' block at its end, whose edge wanders by a seat or two. */
export function crowdBackdropShirt(
  row: number,
  col: number,
  columns: number,
  homeColor: string,
  awayColor: string,
  neutral: readonly string[],
) {
  const own = crowdSeatVariation(col, row, 0, 3);
  const pair = row >> 1;
  const drift = crowdSeatVariation(pair, 0, 0, 5);
  const group = crowdSeatVariation(Math.floor(col / 4 + drift.offset), pair, 0, 19);
  const visitor = (col + 0.5) / columns > 0.82 + (own.offset - 0.5) * 0.04;
  const roll = own.shade < 0.32 ? own.shirt : group.shirt;
  if (roll < (visitor ? 0.92 : 0.76)) return visitor ? awayColor : homeColor;
  return neutral[Math.floor(own.offset * neutral.length)]!;
}
