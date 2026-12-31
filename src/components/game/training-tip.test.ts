import { describe, expect, it } from "vitest";

import { initCareer } from "@/game/career";
import { runDrill } from "@/game/training-drills";
import type { CareerState, Position } from "@/game/types";
import { drillTip } from "./training-tip";

const base = initCareer("bra", "fla", "Ana");
/** The same squad with one sector clearly behind the others. */
const weakIn = (pos: Position): CareerState => ({
  ...base,
  players: Object.fromEntries(
    Object.entries(base.players).map(([id, p]) => [
      id,
      { ...p, ovr: p.pos === pos ? 60 : 80, developmentBase: undefined },
    ]),
  ),
});

describe("the drill to look at first", () => {
  it.each([
    ["GK", "goleiros"],
    ["DF", "bolaparada"],
    ["MF", "posse"],
    ["FW", "finalizacao"],
  ] as const)("helps the weakest sector, %s, for the least wear", (pos, id) => {
    expect(drillTip(weakIn(pos), 90)).toMatchObject({ drill: { id }, why: "weak", sector: pos });
  });

  it("spares a tired squad", () => {
    expect(drillTip(weakIn("FW"), 60)).toMatchObject({ drill: { fatigue: 3 }, why: "tired" });
  });

  it("has nothing to say once the round is trained", () => {
    expect(drillTip(runDrill(base, "posse"), 90)).toBeNull();
  });
});
