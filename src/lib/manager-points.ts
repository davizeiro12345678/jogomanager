import type { ManagerAttributes } from "@/game/types";

/** Points a new manager shares between the five skills. */
const POINTS = 30;

export const pointsLeft = (attrs: ManagerAttributes) =>
  POINTS - Object.values(attrs).reduce((sum, value) => sum + value, 0);
