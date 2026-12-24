import { describe, expect, it } from "vitest";

import { FIELD_GROUPS, GK_GROUPS, PERSONALITIES, TRAITS } from "@/game/attributes";
import { relationshipLabel } from "@/game/career-world";
import { gameWord } from "./game-words";

const fromTheGame = [
  ...PERSONALITIES,
  ...TRAITS,
  ...FIELD_GROUPS.map((group) => group.label),
  ...GK_GROUPS.map((group) => group.label),
  ...["destro", "canhoto", "ambidestro"],
  ...[90, 70, 50, 10].map(relationshipLabel),
];

describe("words saved in Portuguese", () => {
  it("keeps Portuguese as the game wrote it", () => {
    for (const word of fromTheGame) expect(gameWord(word, "pt")).toBe(word);
  });

  it.each(["en", "es"] as const)("has a %s word in the right place", (locale) => {
    expect(gameWord("líder", locale)).toMatch(/^(leader|líder)$/);
    expect(gameWord("destro", locale)).toMatch(/^(right|diestro)$/);
    expect(gameWord("Finalizador frio", locale)).toMatch(/^(Cold finisher|Definidor frío)$/);
    expect(gameWord("desgastada", locale)).toMatch(/^(worn out|desgastada)$/);
  });

  it("translates every word the game can save", () => {
    const same = fromTheGame.filter((word) => gameWord(word, "en") === word);
    expect(same).toEqual(["Mental", "Mental"]);
  });

  it("shows an unknown word as it is", () => {
    expect(gameWord("curioso", "en")).toBe("curioso");
  });
});
