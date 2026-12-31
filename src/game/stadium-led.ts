/** Adverts drawn side by side in the ribbon texture. */
export const LED_ADVERTS = 8;
/** Seconds an advert stands still, and how long the slide to the next takes. */
const HOLD = 9;
const SLIDE = 1.2;

/** Texture offset of the ribbon: it rests on whole adverts and slides between. */
export function ledSlide(time: number, reducedMotion: boolean) {
  const step = Math.floor(time / HOLD);
  const t = reducedMotion ? 1 : Math.min(1, (time - step * HOLD) / SLIDE);
  return ((step + t * t * (3 - 2 * t)) / LED_ADVERTS) % 1;
}

/**
 * `ledMesh(cell)`: the diodes of a panel, one per whole cell. The mean stays at
 * 1, so the picture keeps its brightness when the mesh melts with distance.
 */
export const LED_MESH_GLSL = `
float ledMesh(vec2 cell) {
  vec2 pixel = fwidth(cell);
  float diode = 1.0 - smoothstep(0.2, 0.44, length(fract(cell) - 0.5));
  return mix(1.0, 0.4 + 1.8 * diode, 1.0 - smoothstep(0.22, 0.55, max(pixel.x, pixel.y)));
}`;
