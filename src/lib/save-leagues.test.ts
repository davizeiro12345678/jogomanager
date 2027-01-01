import { beforeEach, expect, it, vi } from "vitest";

const pack = vi.hoisted(() => ({
  MORE_LEAGUE_IDS: new Set(["bol2", "acre"]),
  loadMoreLeagues: vi.fn<() => Promise<void>>(),
}));
const catalog = vi.hoisted(() => ({
  ensureImportedLeague: vi.fn<(id: string) => Promise<boolean>>(),
}));
vi.mock("@/game/data/more-leagues", () => pack);
vi.mock("@/lib/db-catalog", () => catalog);

import { bringSaveLeagues } from "./save-leagues";

beforeEach(() => {
  pack.loadMoreLeagues.mockReset().mockResolvedValue();
  catalog.ensureImportedLeague.mockReset().mockResolvedValue(true);
});

it("waits for the leagues before any save is opened", async () => {
  let arrive = () => {};
  pack.loadMoreLeagues.mockReturnValue(new Promise((resolve) => (arrive = resolve)));
  const opened = vi.fn();
  const opening = bringSaveLeagues({ leagueId: "bra" }).then(opened);
  await Promise.resolve();
  expect(opened).not.toHaveBeenCalled();
  arrive();
  await opening;
  expect(opened).toHaveBeenCalledOnce();
  expect(catalog.ensureImportedLeague).not.toHaveBeenCalled();
});

it("opens a career of the first download without internet, and no other", async () => {
  pack.loadMoreLeagues.mockRejectedValue(new Error("sem internet"));
  await expect(bringSaveLeagues({ leagueId: "bra" })).resolves.toBeUndefined();
  for (const career of [
    { leagueId: "bol2" },
    { leagueId: "bra4", regionalLeagueId: "acre" },
    { leagueId: "bra", leagueClubs: { bol2: ["a", "b"] } },
  ])
    await expect(bringSaveLeagues(career)).rejects.toThrow("sem internet");
});

it("keeps closed a career whose imported league cannot be read", async () => {
  await bringSaveLeagues({ leagueId: "af205" });
  expect(catalog.ensureImportedLeague).toHaveBeenCalledWith("af205");
  catalog.ensureImportedLeague.mockResolvedValue(false);
  await expect(bringSaveLeagues({ leagueId: "af205" })).rejects.toThrow("af205");
});
