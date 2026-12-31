import { describe, expect, it } from "vitest";
import { initCareer } from "./career";
import { acceptOffer } from "./career-jobs";
import { sellToClub } from "./realMarket";
import { releasePlayer } from "./transfers";

/** A career whose club has one goalkeeper of its own, plus one on loan. */
function oneKeeper() {
  const state = initCareer("bra", "fla", "Teste");
  const [own, loaned, ...others] = Object.values(state.players).filter(
    (p) => p.clubId === state.clubId && p.pos === "GK",
  );
  const players = { ...state.players };
  for (const p of others) delete players[p.id];
  players[loaned!.id] = { ...loaned!, loan: { clubId: "pal", untilSeason: 1 } };
  const offer = {
    id: "offer",
    playerId: own!.id,
    clubId: "pal",
    amount: 12,
    wage: own!.wage,
    season: state.season,
    round: state.round,
    expiresRound: state.round + 3,
  };
  return { state: { ...state, players, offers: [offer] }, keeper: own!.id };
}

describe("the last goalkeeper of the club", () => {
  it("cannot be sold, released or given up to an offer", () => {
    const { state, keeper } = oneKeeper();
    expect(acceptOffer(state, "offer")).toBe(state);
    expect(sellToClub(state, keeper, "pal", 10)).toBe(state);
    expect(releasePlayer(state, keeper)).toBe(state);
  });

  it("can leave when another goalkeeper of the club stays", () => {
    const { state, keeper } = oneKeeper();
    const spare = { ...state.players[keeper]!, id: "spare-keeper" };
    const two = { ...state, players: { ...state.players, "spare-keeper": spare } };
    expect(releasePlayer(two, keeper).players[keeper]).toBeUndefined();
  });
});
