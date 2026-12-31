import { expect, it } from "vitest";

import { initCareer, migrateCareer } from "./career";
import { type RealTarget, sellToClub, signRealPlayer } from "./realMarket";

const target = {
  id: "9",
  name: "Rui Alves",
  age: 24,
  pos: "MF",
  ovr: 78,
  clubId: "vas",
} as RealTarget;

it("keeps both lines of a player signed, sold and signed again in one season", () => {
  const start = initCareer("bra", "fla", "Ana");
  const rich = { ...start, finances: { ...start.finances, budget: 900 } };
  const signed = signRealPlayer(rich, target, { fee: 5, wage: 80 });
  const sold = sellToClub(signed, "real-9", "pal", 5);
  const again = signRealPlayer(sold, target, { fee: 5, wage: 80 });
  const lines = again.financeLedger!.filter(({ label }) => label.startsWith("Rui Alves"));
  expect(lines).toHaveLength(2);
  expect(new Set(again.financeLedger!.map(({ id }) => id)).size).toBe(again.financeLedger!.length);
  // A healthy save is not announced as repaired when it opens again.
  expect(migrateCareer(again)!.financeLedger).toEqual(again.financeLedger);
});
