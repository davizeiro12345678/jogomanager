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
  return { environment: 0.24 + w * 0.27, roughness: 0.96 - w * 0.17 };
}

/** Keep recognizable home/away sections in the distant crowd atlas without
 * painting perfectly vertical color boundaries through every row. */
export function crowdBackdropShirt(
  row: number,
  col: number,
  columns: number,
  homeColor: string,
  awayColor: string,
  neutral: readonly string[],
) {
  const sector = (col + 0.5) / columns;
  const rowKey = Math.imul(row + 1, 0x85ebca77);
  const seatKey = rowKey ^ Math.imul(col + 1, 0x9e3779b1);
  const edgeOffset = (mix(rowKey ^ 0x16c2f8b9) - 0.5) * 0.036;
  const home = Math.max(0, Math.min(1, (0.34 + edgeOffset - sector) / 0.08));
  const away = Math.max(0, Math.min(1, (sector - 0.78 + edgeOffset) / 0.08));
  const draw = mix(seatKey ^ 0x4bf725a1);
  if (draw < home * 0.82) return homeColor;
  if (draw < away * 0.82) return awayColor;
  return neutral[Math.floor(mix(seatKey ^ 0x35a4f123) * neutral.length)]!;
}
