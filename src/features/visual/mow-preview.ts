import type { MowPattern } from "@/components/game/stadium/textures/grass";

const dark = "#2f7d3a";
const light = "#3d9a4a";
const bands = (angle: string, width: number) =>
  `repeating-linear-gradient(${angle}, ${dark} 0 ${width}px, ${light} ${width}px ${width * 2}px)`;
const rings = (width: number) =>
  `repeating-radial-gradient(circle at 50% 50%, ${dark} 0 ${width}px, ${light} ${width}px ${width * 2}px)`;
const shade = (angle: string, width: number) =>
  `repeating-linear-gradient(${angle}, rgba(255,255,255,.07) 0 ${width}px, transparent ${width}px ${width * 2}px)`;

/** The grass drawn flat, so the choice is visible without opening the stadium. */
export const MOW_PREVIEW: Record<MowPattern, string> = {
  stripes: bands("90deg", 12),
  checker: `${shade("0deg", 16)}, ${bands("90deg", 16)}`,
  rings: rings(12),
  diagonal: bands("45deg", 14),
  wide: bands("90deg", 26),
  diamond: `${shade("-45deg", 14)}, ${bands("45deg", 14)}`,
  fine: `${shade("0deg", 8)}, ${bands("90deg", 8)}`,
  spiral: `${shade("90deg", 18)}, ${rings(10)}`,
  bands: bands("0deg", 20),
};
