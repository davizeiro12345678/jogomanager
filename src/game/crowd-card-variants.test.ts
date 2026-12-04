import { describe, expect, it } from "vitest";
import {
  CROWD_CARD_VARIANTS,
  crowdCardVariant,
  injectCrowdCardAtlasUv,
} from "./crowd-card-variants";

describe("distant crowd pose atlas", () => {
  it("maps deterministic per-seat style to every pose without exceeding the atlas", () => {
    expect(CROWD_CARD_VARIANTS).toBe(4);
    expect([0, 0.24, 0.25, 0.49, 0.5, 0.74, 0.75, 0.999, 1].map(crowdCardVariant)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 3,
    ]);
    expect(crowdCardVariant(NaN)).toBe(0);
    expect(crowdCardVariant(-Infinity)).toBe(0);
    expect(crowdCardVariant(Infinity)).toBe(0);
    expect(crowdCardVariant(-1)).toBe(0);
  });

  it("offsets only the alpha-map UV at the vertex stage and keeps non-map shaders unchanged", () => {
    const original = "start\n#include <uv_vertex>\nend";
    const edited = injectCrowdCardAtlasUv(original);
    expect(edited).toContain("#ifdef USE_MAP");
    expect(edited).toContain("vMapUv.x");
    expect(edited).toContain("crowdStyle.x");
    expect(edited).toContain("/ 4.0");
    expect(edited).toContain("#include <uv_vertex>");
    expect(injectCrowdCardAtlasUv("void main(){}")).toBe("void main(){}");
    expect(injectCrowdCardAtlasUv(edited)).toBe(edited);
  });
});
