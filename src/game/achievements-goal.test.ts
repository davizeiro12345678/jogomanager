import { expect, it } from "vitest";

import { careerMilestones } from "./achievements";
import { initCareer } from "./career";
import type { CareerState, MatchLogEntry } from "./types";

it("never asks for more matches than the save keeps", () => {
  const match = { gf: 1, ga: 0 } as unknown as MatchLogEntry;
  const career: CareerState = {
    ...initCareer("bra", "fla", "Ana"),
    matchLog: Array.from({ length: 400 }, () => match),
  };
  expect(careerMilestones(career).find(({ id }) => id === "jogos")).toMatchObject({
    value: 400,
    target: 400,
  });
});
