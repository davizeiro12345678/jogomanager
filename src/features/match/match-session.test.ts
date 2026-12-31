import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { migrateCareer } from "@/game/career-migration";
import { withCareerWorld } from "@/game/career-world";

const advance = vi.hoisted(() => vi.fn());
vi.mock("@/game/simWorkerClient", () => ({ advanceRoundAsync: advance }));

import { careerOnScreen, saveRound } from "./match-session";

const career = withCareerWorld(initCareer("bra", "fla", "Marina Duarte"));
const quiet = { loading: false, over: false };

describe("the career of the match on screen", () => {
  it("does not restart the match when the save is read again", () => {
    // What the window's focus brings after half a minute away: the same save, as
    // the device or the cloud gives it back.
    const read = migrateCareer(JSON.parse(JSON.stringify(career)));
    expect(read).not.toBe(career);
    expect(careerOnScreen(career, read, quiet)).toBe(career);
  });

  it("keeps the match while the career is hidden by a write or a slow reading", () => {
    expect(careerOnScreen(career, null, { loading: true, over: false })).toBe(career);
    expect(careerOnScreen(null, null, { loading: true, over: false })).toBeNull();
  });

  it("leaves the match when the career is gone or is another one", () => {
    expect(careerOnScreen(career, null, quiet)).toBeNull();
    for (const other of [
      { ...career, round: career.round + 1 },
      { ...career, season: career.season + 1 },
      { ...career, clubId: "pal" },
      { ...career, managerName: "Outra pessoa" },
    ])
      expect(careerOnScreen(career, other, quiet)).toBe(other);
  });

  it("does not open the next round behind the report of the one just saved", () => {
    const next = { ...career, round: career.round + 1 };
    expect(careerOnScreen(career, next, { loading: false, over: true })).toBe(career);
    expect(careerOnScreen(career, null, { loading: true, over: true })).toBe(career);
  });
});

describe("saving the round of a match", () => {
  const next = { ...career, round: career.round + 1 };
  beforeEach(() => advance.mockReset().mockResolvedValue(next));

  it("tells a result that was not kept from one that was", async () => {
    const score = { hg: 2, ag: 1 };
    await expect(saveRound(career, score, [], () => true)).resolves.toBe(next);
    await expect(saveRound(career, score, [], () => false)).resolves.toBeNull();
    expect(advance).toHaveBeenCalledWith(career, score, []);
  });
});
