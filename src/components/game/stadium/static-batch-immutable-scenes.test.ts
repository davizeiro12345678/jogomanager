import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@react-three/fiber", () => ({ useFrame: () => undefined }));
vi.mock("./textures/light-glow", () => ({ lightGlowTexture: () => null }));
vi.mock("./StaticBatch", () => ({
  StaticBatch: ({ immutable, signature }: { immutable?: boolean; signature?: string }) =>
    createElement("div", {
      "data-batch-immutable": String(immutable === true),
      "data-batch-signature": signature,
    }),
}));

import { Floodlights } from "./StadiumFloodlights";
import { StadiumRoof } from "./StadiumRoof";

describe("static scene observation budgets", () => {
  it("commits permanent roof geometry as an immutable batch", () => {
    const markup = renderToStaticMarkup(createElement(StadiumRoof, { rings: 8 }));
    expect(markup).toContain('data-batch-immutable="true"');
    expect(markup).toContain('data-batch-signature="roof:8"');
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
    expect(dry).toContain('data-batch-signature="floodlights:noite:alta:0"');
    expect(wet).toContain('data-batch-signature="floodlights:noite:alta:0.8"');
  });
});
