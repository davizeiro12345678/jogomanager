import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const page = readFileSync(new URL("./replays.tsx", import.meta.url), "utf8");

it("plays a recording at the pace of the live match", () => {
  expect(page).toContain("sim.step(dt * LIVE_MATCH_CLOCK_SCALE)");
});

it("says in the list when a recording stops before its match does", () => {
  expect(page).toContain("<CutNote replay={replay} />");
});
