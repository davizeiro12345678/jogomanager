import { expect, it } from "vitest";

import { MOVEMENTS } from "@/components/game/players/player-studio-setup";
import { studioMovementLabel } from "./studio-movement-messages";

it.each(["en", "es", "fr", "de"] as const)("translates every studio movement to %s", (lang) => {
  const labels = MOVEMENTS.map((m) => studioMovementLabel(lang, m.id, `missing:${m.id}`));
  expect(labels.filter((label) => !label || label.startsWith("missing:"))).toEqual([]);
  expect(new Set(labels).size).toBe(MOVEMENTS.length);
});
