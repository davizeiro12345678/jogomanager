import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./quick-cover.css", import.meta.url), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

describe("quick match cover", () => {
  it("keeps blurred shadows off its text so translation cannot delay the largest paint", () => {
    expect(css).toContain(".jm-quick-title h1");
    expect(css).not.toMatch(/text-shadow|drop-shadow/);
  });
});
