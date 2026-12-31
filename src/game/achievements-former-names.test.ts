import { expect, it } from "vitest";
import { evaluateAchievements } from "./achievements";
import { initCareer } from "./career";
import { getLeague } from "./data/leagues";

it("does not take a league title saved under its former name for a cup", () => {
  const fresh = initCareer("sco2", getLeague("sco2").clubs[0]!.id, "Título antigo");
  const champion = (name: string) =>
    evaluateAchievements({ ...fresh, trophies: [{ season: 1, name }] });
  expect(champion("Scottish Championship")).not.toContain("campeao-copa");
  expect(champion("Scottish Cup")).toContain("campeao-copa");
});
