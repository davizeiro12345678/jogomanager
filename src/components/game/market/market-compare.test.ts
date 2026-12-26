import { afterEach, describe, expect, it } from "vitest";

import { acceptOffer, initCareer } from "@/game/career";
import { playerForDisplay } from "@/game/player-development";
import { askingPrice, quoteRealSigning, type RealTarget, wageAsk } from "@/game/realMarket";
import type { CareerState, Player } from "@/game/types";
import {
  freeCash,
  percentFromValue,
  readOffer,
  readTarget,
  weakestSector,
  weakestStarter,
} from "./market-compare";
import { askMarket, forgetWish, marketWish } from "./market-filters";

const career = initCareer("bra", "fla", "Ana");
const starters = career.lineup.map((id) => playerForDisplay(career.players[id]!, career));
const target = (more: Partial<RealTarget> = {}): RealTarget => ({
  id: "alvo-1",
  name: "Rui Alves",
  age: 24,
  pos: "MF",
  ovr: 78,
  number: 8,
  nationality: null,
  photo: null,
  clubId: "pal",
  ...more,
});
const withCash = (budget: number): CareerState => ({
  ...career,
  finances: { ...career.finances, budget },
});
function withOffer(player: Player, share: number, state = career): CareerState {
  return {
    ...state,
    offers: [
      {
        id: "offer-1",
        playerId: player.id,
        clubId: "mci",
        amount: player.value * share,
        wage: player.wage,
        season: state.season,
        round: state.round,
        expiresRound: state.round + 2,
      },
    ],
  };
}

describe("an offer against the value of the player", () => {
  it.each([
    [9.72, 12.5, -22],
    [12.5, 12.5, 0],
    [15, 12.5, 20],
    [12.499, 12.5, 0],
  ])("%f for a player worth %f is %i%%", (amount, value, percent) => {
    expect(percentFromValue(amount, value)).toBe(percent);
  });

  it("compares nothing with a player without a value", () => {
    expect(percentFromValue(3, 0)).toBeNull();
    expect(percentFromValue(Number.NaN, 3)).toBeNull();
  });
});

describe("what a sale takes from the team", () => {
  const starter = career.players[career.lineup[5]!]!;
  const reserve = Object.values(career.players).find(
    (player) => player.clubId === career.clubId && !career.lineup.includes(player.id),
  )!;

  it("names whoever the game puts in the place of a starter", () => {
    const state = withOffer(starter, 0.78);
    const sale = readOffer(state, state.offers[0]!);
    const after = acceptOffer(state, "offer-1");
    expect(sale).toMatchObject({ percent: -22, starter: true, allowed: true });
    expect(sale.heir!.id).toBe(after.lineup[5]);
    expect(sale.heir!.id).not.toBe(starter.id);
    expect(sale.cashAfter).toBe(after.finances.budget);
    expect(sale.fansLost).toBe(Math.round(state.fanApproval - after.fanApproval));
  });

  it("has nobody to name for a reserve", () => {
    const state = withOffer(reserve, 1.1);
    expect(readOffer(state, state.offers[0]!)).toMatchObject({
      percent: 10,
      starter: false,
      heir: null,
      allowed: true,
    });
  });

  it("knows when the squad is too small to let him go", () => {
    const kept = new Set([...career.lineup, ...career.bench].slice(0, 16));
    const players = Object.fromEntries(
      Object.entries(career.players).filter(
        ([id, p]) => p.clubId !== career.clubId || kept.has(id),
      ),
    );
    const state = withOffer(starter, 1, { ...career, players });
    expect(readOffer(state, state.offers[0]!)).toMatchObject({ allowed: false, heir: null });
  });
});

describe("the squad beside the market", () => {
  it("measures against the weakest starter of the position", () => {
    for (const pos of ["GK", "DF", "MF", "FW"] as const) {
      const levels = starters.filter((player) => player.pos === pos).map((player) => player.ovr);
      expect(weakestStarter(career, pos)?.ovr).toBe(Math.min(...levels));
    }
  });

  it("finds the position with the lowest average", () => {
    const average = (pos: string) => {
      const levels = starters.filter((player) => player.pos === pos).map((player) => player.ovr);
      return levels.reduce((sum, level) => sum + level, 0) / levels.length;
    };
    const lowest = Math.min(...["GK", "DF", "MF", "FW"].map(average));
    const sector = weakestSector(career)!;
    expect(average(sector.pos)).toBe(lowest);
    expect(sector.level).toBe(Math.round(lowest));
  });

  it("says how many levels a signing would add or take", () => {
    const rival = weakestStarter(career, "MF")!;
    expect(readTarget(career, target({ ovr: rival.ovr + 4 }))).toMatchObject({ gain: 4 });
    expect(readTarget(career, target({ ovr: rival.ovr - 6 }))).toMatchObject({ gain: -6 });
  });

  it("has no comparison without a starter in the position", () => {
    const lineup = career.lineup.filter((id) => career.players[id]!.pos !== "FW");
    const state = { ...career, lineup };
    expect(weakestStarter(state, "FW")).toBeNull();
    expect(readTarget(state, target({ pos: "FW" }))).toMatchObject({ rival: null, gain: 0 });
  });
});

describe("the cash beside the market", () => {
  it("agrees with the contract about what the club can pay", () => {
    const player = target();
    const need = readTarget(withCash(0), player).missing;
    expect(need).toBeGreaterThan(askingPrice(player, career));
    const signs = (budget: number) =>
      quoteRealSigning(withCash(budget), player, {
        fee: askingPrice(player, career),
        wage: wageAsk(player),
      }).affordable;
    expect(readTarget(withCash(need + 0.01), player).missing).toBe(0);
    expect(signs(need + 0.01)).toBe(true);
    expect(readTarget(withCash(need - 3), player).missing).toBeCloseTo(3, 2);
  });

  it("keeps four weeks of bills out of what is free", () => {
    expect(freeCash(withCash(100))).toBeLessThan(100);
    expect(freeCash(withCash(0))).toBeLessThan(0);
  });
});

describe("a filter asked for by another page", () => {
  afterEach(forgetWish);

  it("is read as often as React needs and then forgotten", () => {
    expect(marketWish()).toBeNull();
    askMarket({ kind: "search", pos: "DF", minOvr: 70 });
    expect(marketWish()).toEqual({ kind: "search", pos: "DF", minOvr: 70 });
    expect(marketWish()).toEqual({ kind: "search", pos: "DF", minOvr: 70 });
    forgetWish();
    expect(marketWish()).toBeNull();
  });
});
