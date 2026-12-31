import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./studio.css", import.meta.url), "utf8")
  .replace(/\r\n/g, "\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");
/** What the rules of one selector say, together, outside and inside media queries. */
const rules = (selector: string) =>
  [...css.matchAll(/^\s*([^{}@]+)\{([^}]*)\}/gm)]
    .filter(([, names]) => names!.split(",").some((name) => name.trim() === selector))
    .map(([, , body]) => body)
    .join("");

describe("the player studio on a narrow phone", () => {
  it("keeps the icon of each tab at its size beside a long label", () => {
    expect(rules(".studio-tabs svg")).toMatch(/flex-shrink:\s*0/);
  });

  it("gives the labels the room the icons no longer lend them", () => {
    const phone = css.split("@media (max-width: 40rem)").slice(1).join("");
    expect(phone).toMatch(/\.studio-tabs button\s*\{[^}]*padding-inline:\s*var\(--space-2\)/);
  });

  it("leaves the height chip as wide as its text when the toolbar becomes a grid", () => {
    expect(rules(".studio-toolbar")).toMatch(/display:\s*grid/);
    expect(rules(".studio-height")).toMatch(/justify-self:\s*start/);
  });
});
