/** Angles of the paint arc within the playing surface. Canvas Z increases downward. */
export function pitchCornerArc(xSide: -1 | 1, zSide: -1 | 1) {
  const start = zSide < 0 ? (xSide < 0 ? 0 : Math.PI / 2) : xSide < 0 ? -Math.PI / 2 : Math.PI;
  return [start, start + Math.PI / 2] as const;
}
