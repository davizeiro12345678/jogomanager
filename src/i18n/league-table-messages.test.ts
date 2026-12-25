import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { placeReason } from "./league-table-messages";

describe("why a club has its place", () => {
  const source = readFileSync(new URL("../game/competition-season.ts", import.meta.url), "utf8");
  it("knows every reason the game writes about an earned place", () => {
    // The last argument of each `add(...)`, with a value in place of each blank.
    const reasons = [
      "3º na Brasileirão Série A",
      "Campeão da Copa do Brasil",
      "Vice da Copa do Brasil",
      "Campeão continental da temporada anterior",
      "Próximo colocado elegível na liga",
      "Classificação nacional para torneio regional",
    ];
    for (const written of [
      "Campeão continental da temporada anterior",
      "Próximo colocado",
      "Classificação nacional",
    ])
      expect(source).toContain(written);
    for (const lang of ["pt-BR", "en", "es"] as const)
      for (const reason of reasons)
        expect(placeReason(reason, lang), reason).not.toMatch(/^$|[{}]/);
  });
  it("keeps the number and the name of the cup", () => {
    expect(placeReason("3º na Brasileirão Série A", "en")).toBe("#3 in the league");
    expect(placeReason("Vice da Copa do Brasil", "es")).toBe("Subcampeón de Copa do Brasil");
  });
});
