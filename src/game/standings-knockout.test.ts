import { expect, it } from "vitest";

import { tableDetails, tableFromFixtures } from "./standings";
import type { Fixture } from "./types";

const game = (home: string, away: string, hg: number, ag: number, stage?: string) =>
  ({
    id: `${home}-${away}-${stage}`,
    round: 1,
    home,
    away,
    homeGoals: hg,
    awayGoals: ag,
    ...(stage ? { stage } : {}),
  }) as Fixture;

it("leaves the knock-out out of the points and of the head-to-head", () => {
  // Level on everything that comes before the matches between the two.
  const league = [
    game("fla", "pal", 1, 0),
    game("pal", "fla", 1, 0),
    game("fla", "vas", 2, 0),
    game("pal", "vas", 2, 0),
  ];
  const clubs = ["pal", "fla", "vas"];
  const before = tableFromFixtures(clubs, league, "Brasil");
  const after = tableFromFixtures(
    clubs,
    [...league, game("pal", "fla", 5, 0, "d-b"), game("fla", "pal", 0, 4, "d-b")],
    "Brasil",
  );
  expect(after).toEqual(before);
  expect(after.slice(0, 2).map((row) => row.pts)).toEqual([6, 6]);
  // The same two scores as rounds of the league do decide.
  const rounds = [...league, game("pal", "fla", 5, 0), game("fla", "pal", 0, 4)];
  expect(tableFromFixtures(clubs, rounds, "Brasil")[0]).toMatchObject({ clubId: "pal", p: 5 });
});

it("leaves the knock-out out of the home and away points", () => {
  const league = [game("fla", "pal", 1, 0), game("pal", "fla", 0, 2)];
  const bracket = [game("fla", "pal", 3, 0, "d-b"), game("pal", "fla", 0, 3, "d-b")];
  expect(tableDetails([...league, ...bracket], "fla")).toMatchObject({
    homePoints: 3,
    awayPoints: 3,
  });
});
