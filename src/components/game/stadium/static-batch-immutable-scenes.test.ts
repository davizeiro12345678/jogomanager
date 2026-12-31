import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@react-three/fiber", () => ({ useFrame: () => undefined, useThree: () => ({}) }));
vi.mock("./textures/light-glow", () => ({ lightGlowTexture: () => null }));
vi.mock("./StaticBatch", () => ({
  StaticBatch: ({ immutable, signature }: { immutable?: boolean; signature?: string }) =>
    createElement("div", {
      "data-batch-immutable": String(immutable === true),
      "data-batch-signature": signature,
    }),
}));

vi.mock("./GoalNet", () => ({ GoalNet: () => null }));
vi.mock("@/game/textures/ktx2", () => ({ useKtx2Revision: () => 0, ktx2: () => null }));

import { Floodlights } from "./StadiumFloodlights";
import { Goal } from "./StadiumGoals";
import type { SimView } from "@/game/sim-contracts";
import { StadiumRoof } from "./StadiumRoof";

describe("static scene observation budgets", () => {
  it("batches the fixed goalposts once while the parent frame shakes independently", () => {
    const sim = {} as SimView;
    for (const side of [-1, 1]) {
      const markup = renderToStaticMarkup(createElement(Goal, { side, quality: "alta", sim }));
      expect(markup).toContain('data-batch-immutable="true"');
      expect(markup).toContain(`data-batch-signature="goal-frame:${side}:alta"`);
    }
  });
  it("commits permanent roof geometry as an immutable batch", () => {
    const markup = renderToStaticMarkup(createElement(StadiumRoof, { rings: 8, time: "dia" }));
    expect(markup).toContain('data-batch-immutable="true"');
    expect(markup).toContain('data-batch-signature="roof:8:dia:false"');
  });

  it("tracks weather-dependent floodlight appearance in an immutable batch key", () => {
    const dry = renderToStaticMarkup(
      createElement(Floodlights, { time: "noite", quality: "alta", wet: 0 }),
    );
    const wet = renderToStaticMarkup(
      createElement(Floodlights, { time: "noite", quality: "alta", wet: 0.8 }),
    );
    expect(dry).toContain('data-batch-immutable="true"');
    expect(wet).toContain('data-batch-immutable="true"');
    expect(dry).toContain('data-batch-signature="floodlights:noite:alta:0:7:total"');
    expect(wet).toContain('data-batch-signature="floodlights:noite:alta:16:7:total"');
  });
});
