import { describe, expect, it } from "vitest";

import { fixedDecimals } from "./feature-messages";

describe("fixed decimals", () => {
  it("follow the language of the screen and keep the last zero", () => {
    expect(fixedDecimals(7.3, 1, "pt-BR")).toBe("7,3");
    expect(fixedDecimals(7, 1, "es")).toBe("7,0");
    expect(fixedDecimals(7.256, 2, "en")).toBe("7.26");
    // Languages without their own pack read English words, so English numbers too.
    expect(fixedDecimals(7.3, 1, "ja")).toBe("7.3");
  });
});
