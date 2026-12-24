import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { quickMatchStrengthMessages } from "./quick-match-strength";

describe("quick match strength badge", () => {
  it("translates visible and accessible labels in Portuguese, English and Spanish", () => {
    expect(quickMatchStrengthMessages("pt-BR")).toEqual({
      label: "Força",
      accessibleLabel: "Força de referência",
    });
    expect(quickMatchStrengthMessages("en")).toEqual({
      label: "Strength",
      accessibleLabel: "Reference strength",
    });
    expect(quickMatchStrengthMessages("es")).toEqual({
      label: "Fuerza",
      accessibleLabel: "Fuerza de referencia",
    });
  });

  it("uses translated labels for both the visible text and accessible name", () => {
    const source = readFileSync(
      new URL("../components/game/QuickMatchPage.tsx", import.meta.url),
      "utf8",
    );
    expect(source).not.toContain("Força de referência");
    expect(source).not.toContain("Força {selected.strength}");
    expect(source).toContain("quickMatchStrengthMessages(lang)");
    expect(source).toContain("${strengthMessages.accessibleLabel} ${selected.strength}");
    expect(source).toContain("{strengthMessages.label} {selected.strength}");
  });
});
