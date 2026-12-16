import { describe, expect, it } from "vitest";
import { recentCareerTitle, selectCareerCoverContext } from "./cinematic-cover";

describe("selectCareerCoverContext", () => {
  it("selects trophy, office, medical, training, press, and stadium contexts deterministically", () => {
    expect(
      selectCareerCoverContext({
        injuredCount: 0,
        boardApproval: 80,
        drillDone: true,
        hasNextFixture: true,
        recentResultsCount: 3,
        titleConfirmed: true,
      }).kind,
    ).toBe("trophy");

    expect(
      selectCareerCoverContext({
        injuredCount: 0,
        boardApproval: 35,
        drillDone: false,
        hasNextFixture: true,
        recentResultsCount: 3,
      }).kind,
    ).toBe("office");

    expect(
      selectCareerCoverContext({
        injuredCount: 3,
        boardApproval: 70,
        drillDone: false,
        hasNextFixture: true,
        recentResultsCount: 3,
      }).kind,
    ).toBe("medical");

    expect(
      selectCareerCoverContext({
        injuredCount: 0,
        boardApproval: 70,
        drillDone: false,
        hasNextFixture: true,
        recentResultsCount: 3,
      }).kind,
    ).toBe("training");

    expect(
      selectCareerCoverContext({
        injuredCount: 0,
        boardApproval: 70,
        drillDone: true,
        hasNextFixture: false,
        recentResultsCount: 10,
      }).kind,
    ).toBe("press");

    expect(
      selectCareerCoverContext({
        injuredCount: 0,
        boardApproval: 70,
        drillDone: true,
        hasNextFixture: true,
        recentResultsCount: 3,
      }).kind,
    ).toBe("stadium");
  });
});

describe("title presentation from settled results", () => {
  const trophy = { name: "Liga", season: 1 };
  const next = {
    season: 2,
    round: 1,
    clubId: "A",
    history: [{ season: 1, championId: "A", pts: 80, w: 26, d: 2, l: 0, position: 1 }],
    trophies: [trophy],
    news: [],
  };
  it("requires both the season winner and trophy, and only appears on return", () => {
    expect(recentCareerTitle(next)).toEqual(trophy);
    expect(recentCareerTitle({ ...next, clubId: "B" })).toBeUndefined();
    expect(recentCareerTitle({ ...next, trophies: [] })).toBeUndefined();
    expect(recentCareerTitle({ ...next, round: 2 })).toBeUndefined();
  });
  it("requires a cup victory notice from this round or the preceding round", () => {
    const win = {
      ...next,
      season: 1,
      round: 15,
      news: [
        {
          id: "cup-win-a-1",
          round: 14,
          season: 1,
          title: "Campeão da Liga!",
          kind: "premio" as const,
          body: "",
        },
      ],
    };
    expect(recentCareerTitle(win)).toEqual(trophy);
    expect(recentCareerTitle({ ...win, round: 16 })).toBeUndefined();
    expect(recentCareerTitle({ ...win, trophies: [{ ...trophy, name: "Copa" }] })).toBeUndefined();
  });
});
