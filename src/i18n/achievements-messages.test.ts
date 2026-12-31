import { expect, it } from "vitest";

import { ACHIEVEMENTS } from "@/game/achievements";
import { achievementsMessages } from "./achievements-messages";

it("names every achievement, and says how to get it, in the three languages", () => {
  for (const lang of ["pt-BR", "en", "es"] as const) {
    const text: Readonly<Record<string, string>> = achievementsMessages(lang);
    const named = Object.keys(text).filter((key) => /^a_.*(?<!_how)$/.test(key));
    expect(named.sort()).toEqual(ACHIEVEMENTS.map(({ id }) => `a_${id}`).sort());
    for (const { id } of ACHIEVEMENTS) expect(text[`a_${id}_how`], id).toBeTruthy();
  }
});
