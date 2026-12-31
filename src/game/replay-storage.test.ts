import { get, set } from "idb-keyval";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { snapshotMatch, WorkerMatchView } from "./live-match";
import { buildTeamSetup } from "./quickMatch";
import { deleteReplay, listReplays, type Replay, ReplayRecorder, saveReplay } from "./replay";
import { REPLAY_FORMAT_V2 } from "./replay-codec";
import { MatchSim } from "./sim";

const KEY = "manager3d.replays.v3";
const LEGACY_KEY = "manager3d.replays.v2";
const device = new Map<string, unknown>();

vi.mock("idb-keyval", () => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("@/lib/silent-errors", () => ({ reportSilent: vi.fn() }));

function replay(title: string): Replay {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), title);
  const recorder = new ReplayRecorder(sim);
  for (let i = 0; i < 8; i++) {
    sim.step(0.25, 1);
    recorder.sample();
  }
  return { ...recorder.build(title), id: title };
}

const titles = async () => (await listReplays()).map((item) => item.title);

beforeEach(() => {
  // The gallery exists only in a browser; on the server these calls do nothing.
  vi.stubGlobal("window", {});
  device.clear();
  vi.mocked(get).mockImplementation(async (key) => device.get(key as string));
  vi.mocked(set).mockImplementation(async (key, value) => void device.set(key as string, value));
});

afterAll(() => vi.unstubAllGlobals());

describe("replay gallery on the device", () => {
  it("keeps the newest first and at most twenty", async () => {
    const one = replay("match");
    for (let i = 1; i <= 22; i++) await saveReplay({ ...one, id: `m${i}`, title: `m${i}` });
    const kept = await titles();
    expect(kept).toHaveLength(20);
    expect(kept[0]).toBe("m22");
    expect(kept.at(-1)).toBe("m3");
  });

  it("keeps a match watched through the live view, which starts without players", async () => {
    const [home, away] = [buildTeamSetup("fla"), buildTeamSetup("pal")];
    const sim = new MatchSim(home, away, "live");
    const view = new WorkerMatchView(home, away);
    const recorder = new ReplayRecorder(view);
    for (let i = 0; i < 8; i++) {
      sim.step(0.25, 1);
      view.apply(snapshotMatch(sim, i + 1));
      recorder.sample();
    }
    await saveReplay(recorder.build("live"));
    const [kept] = await listReplays();
    expect(kept?.meta).toHaveLength(22);
    expect(kept?.frames.length).toBeGreaterThan(0);
  });

  it("forgets the matches that were stored without players", async () => {
    await saveReplay(replay("good"));
    const [good] = device.get(KEY) as object[];
    device.set(KEY, [{ ...good, id: "empty", meta: [] }, good]);
    await saveReplay(replay("next"));
    expect(device.get(KEY)).toHaveLength(2);
    expect(await titles()).toEqual(["next", "good"]);
  });

  it("does not write over a gallery that could not be read", async () => {
    await saveReplay(replay("old"));
    vi.mocked(get).mockRejectedValueOnce(new Error("storage busy"));
    await saveReplay(replay("new"));
    expect(await titles()).toEqual(["old"]);
  });

  it("tells the page when the gallery cannot be read or the replay stays", async () => {
    await saveReplay(replay("old"));
    vi.mocked(get).mockRejectedValueOnce(new Error("storage busy"));
    await expect(listReplays()).rejects.toThrow("storage busy");
    vi.mocked(set).mockRejectedValueOnce(new Error("no room"));
    await expect(deleteReplay("old")).rejects.toThrow("no room");
    expect(await titles()).toEqual(["old"]);
    await deleteReplay("old");
    expect(await titles()).toEqual([]);
  });

  it("saves without opening the matches already stored", async () => {
    await saveReplay(replay("old"));
    const [old] = device.get(KEY) as unknown[];
    await saveReplay(replay("new"));
    expect((device.get(KEY) as unknown[])[1]).toBe(old);
    expect(await titles()).toEqual(["new", "old"]);
  });

  it("brings the gallery of the previous format along", async () => {
    device.set(LEGACY_KEY, [{ ...replay("legacy"), version: REPLAY_FORMAT_V2 }]);
    await saveReplay(replay("new"));
    expect(await titles()).toEqual(["new", "legacy"]);
    expect((device.get(KEY) as { version: number }[]).map((item) => item.version)).toEqual([3, 3]);
  });
});
