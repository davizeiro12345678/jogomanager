import { describe, expect, it } from "vitest";

import { advanceRound, initCareer } from "./career";
import { nextFixture } from "./season";
import type { CareerState } from "./types";

const lose = (extra: Partial<CareerState>) => {
  const state = { ...initCareer("bra", "fla", "Teste"), pressure: 100, approval: 5, ...extra };
  const home = nextFixture(state)!.home === "fla";
  return advanceRound(state, home ? { hg: 0, ag: 9 } : { hg: 9, ag: 0 }, [], "Liga", 0);
};
const win = (extra: Partial<CareerState>) => {
  const state = { ...initCareer("bra", "fla", "Teste"), ...extra };
  const home = nextFixture(state)!.home === "fla";
  return advanceRound(state, home ? { hg: 9, ag: 0 } : { hg: 0, ag: 9 }, [], "Liga", 0);
};

describe("jogo livre no fechamento da rodada", () => {
  it("só não demite quando a opção está ligada", () => {
    expect(lose({}).sacked).toBe(true);
    expect(lose({ sandbox: { v: 1, rival: 0, safe: false } }).sacked).toBe(true);
    expect(lose({ sandbox: { v: 1, rival: 0, safe: true } }).sacked).toBeFalsy();
  });
  it("nunca libera conquista", () => {
    expect(win({}).achievements?.length).toBeGreaterThan(0);
    expect(win({ sandbox: { v: 1, rival: 0, safe: true } }).achievements ?? []).toEqual([]);
  });
});
