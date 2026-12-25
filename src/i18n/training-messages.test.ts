import { describe, expect, it } from "vitest";

import { ATTR_LABELS } from "@/game/attributes";
import { DRILLS } from "@/game/training-drills";
import { attributeName } from "./attribute-messages";
import { drillWords } from "./training-messages";

describe("training words come from the game and are translated by id", () => {
  it.each(DRILLS)("$id has a name and a description in every language", (drill) => {
    expect(drillWords(drill, "pt")).toEqual({ name: drill.label, about: drill.desc });
    for (const locale of ["en", "es"] as const) {
      const words = drillWords(drill, locale);
      expect(words.name).not.toBe(drill.label);
      expect(words.about).not.toBe(drill.desc);
    }
  });

  it("names every attribute", () => {
    expect(attributeName("ballControl", "en")).toBe("Ball control");
    expect(attributeName("pace", "en")).toBe("Pace");
    expect(attributeName("pace", "pt")).toBe("Velocidade");
    for (const key of Object.keys(ATTR_LABELS) as (keyof typeof ATTR_LABELS)[])
      for (const locale of ["pt", "en", "es"] as const)
        expect(attributeName(key, locale), key).toMatch(/^\p{Lu}[\p{L} ]+$/u);
  });
});
