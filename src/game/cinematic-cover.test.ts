import { describe, expect, it } from "vitest";
import { selectCareerCoverContext } from "./cinematic-cover";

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
