import { afterAll, beforeEach, expect, it, vi } from "vitest";

import type { CareerState, SandboxState } from "@/game/types";

const seen = vi.hoisted(() => ({
  database: new Map<string, unknown>(),
  effects: [] as (() => unknown)[],
  rpc: vi.fn(async () => ({ error: null })),
  capture: vi.fn(),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => unknown) => void seen.effects.push(effect),
  useRef: (current: unknown) => ({ current }),
  useMemo: (make: () => unknown) => make(),
  useSyncExternalStore: (_: unknown, read: () => unknown) => read(),
}));
vi.mock("idb-keyval", () => ({
  get: async (key: string) => seen.database.get(key),
  set: async (key: string, value: unknown) => void seen.database.set(key, value),
  setMany: async (entries: [string, unknown][]) =>
    entries.forEach(([key, value]) => seen.database.set(key, value)),
  del: async (key: string) => void seen.database.delete(key),
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => "account-a" }));
vi.mock("sonner", () => ({ toast: { message: () => undefined } }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/integrations/supabase/client", () => ({
  getConfiguredSupabaseClient: () => ({}),
  supabase: { rpc: seen.rpc },
}));

const tab = new Map<string, string>();
const device = new Map<string, string>();
const box = (map: Map<string, string>) => ({
  getItem: (key: string) => map.get(key) ?? null,
  setItem: (key: string, value: string) => void map.set(key, value),
  removeItem: (key: string) => void map.delete(key),
});
const free = (over: Partial<SandboxState> = {}): SandboxState => ({
  v: 1,
  rival: 0,
  safe: true,
  ...over,
});
const enter = (slot: "normal" | "sandbox") => {
  vi.resetModules();
  tab.set("manager3d.career.slot", slot);
};
const career = async (over: Partial<CareerState> = {}) =>
  ({ ...(await import("@/game/career")).initCareer("bra", "fla", "Ana"), ...over }) as CareerState;

beforeEach(() => {
  for (const map of [tab, device, seen.database]) map.clear();
  seen.effects = [];
  vi.clearAllMocks();
  vi.stubGlobal("window", {
    sessionStorage: box(tab),
    localStorage: box(device),
    addEventListener: () => undefined,
    setInterval: () => 1,
  });
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("localStorage", box(device));
  vi.stubGlobal("sessionStorage", box(tab));
  enter("normal");
});
afterAll(() => vi.unstubAllGlobals());

it("is refused by every door of the cloud, which still take the normal career", async () => {
  const input = await import("./career-input");
  const request = {
    state: await career(),
    expectedOwnerId: "7b0c6d5e-1111-4222-8333-444455556666",
    expectedGeneration: 1,
  };
  const marked = { ...request, state: { ...request.state, sandbox: free() } };
  for (const door of [
    input.parseCareerInput,
    input.parseCareerSaveRequest,
    input.parseCareerCreateRequest,
  ]) {
    expect(() => door(marked)).toThrow(/jogo livre/);
    // Emptying the mark does not open the door either.
    expect(() => door({ ...marked, state: { ...marked.state, sandbox: undefined } })).toThrow();
    expect(door(request).state).toMatchObject({ managerName: "Ana" });
  }
});

it("gives no achievement and sacks nobody who chose to stay", async () => {
  const [{ evaluateAchievements }, { checkSacking }] = await Promise.all([
    import("@/game/achievements"),
    import("@/game/events"),
  ]);
  const winner = await career({
    history: Array.from({ length: 3 }, () => ({ won: 20 })) as never,
    trophies: [{ season: 1, name: "Brasileirão" }] as never,
    pressure: 100,
  });
  expect(evaluateAchievements(winner).length).toBeGreaterThan(0);
  expect(evaluateAchievements({ ...winner, sandbox: free() })).toEqual([]);
  expect(checkSacking(winner).sacked).toBe(true);
  const safe = { ...winner, sandbox: free() };
  expect(checkSacking(safe)).toBe(safe);
  expect(checkSacking({ ...winner, sandbox: free({ safe: false }) }).sacked).toBe(true);
});

it("never reaches the server that takes coins", async () => {
  const use = async () => {
    const { usePaidCareerChanges } = await import("@/hooks/usePaidCareerChanges");
    // eslint-disable-next-line react-hooks/rules-of-hooks -- react is replaced above
    return usePaidCareerChanges({
      career: null,
      saving: false,
      status: "ready",
      update: () => true,
    });
  };
  const request = vi.fn(async () => "charged");
  await expect((await use()).charge(request)).resolves.toBe("charged");
  enter("sandbox");
  await expect((await use()).charge(request)).rejects.toThrow();
  expect(request).toHaveBeenCalledOnce();
});

it("does not count as time played in the ranking", async () => {
  const { useActiveTimeTracking } = await import("@/features/activity/useActiveTimeTracking");
  const run = (state: CareerState) => {
    seen.effects = [];
    // eslint-disable-next-line react-hooks/rules-of-hooks -- react is replaced above
    useActiveTimeTracking(state, true);
    seen.effects.forEach((effect) => effect());
  };
  const normal = await career();
  run({ ...normal, sandbox: free() });
  expect(seen.rpc).not.toHaveBeenCalled();
  run(normal);
  expect(seen.rpc).toHaveBeenCalledOnce();
});

it("keeps its matches out of the normal gallery", async () => {
  const load = async () => import("@/game/replay");
  const { buildTeamSetup } = await import("@/game/quickMatch");
  const { MatchSim } = await import("@/game/sim");
  const { ReplayRecorder, saveReplay } = await load();
  const recorder = new ReplayRecorder(
    new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "x"),
  );
  recorder.sample();
  await saveReplay({ ...recorder.build("normal"), id: "normal" });
  seen.database.set("manager3d.replays.v2", [recorder.build("older")]);
  const before = seen.database.get("manager3d.replays.v3");

  enter("sandbox");
  const gallery = await load();
  expect(await gallery.listReplays()).toEqual([]);
  await gallery.saveReplay({ ...recorder.build("free"), id: "free" });
  await gallery.deleteReplay("normal");
  expect((await gallery.listReplays()).map((item) => item.id)).toEqual(["free"]);
  expect(seen.database.get("manager3d.replays.v3")).toBe(before);
});

it("keeps three copies and leaves the small mirror to the normal careers", async () => {
  const { saveLocalCareer } = await import("./offline/store");
  const mirrors = () => [...device.keys()].filter((key) => /career\.v2\.[^.]+$/.test(key));
  const state = await career({ sandbox: free() });
  for (let round = 1; round <= 5; round++)
    expect(await saveLocalCareer({ ...state, round }, "auto", "sandbox~guest")).toBe(true);
  expect(mirrors()).toEqual([]);
  const copies = [...seen.database].find(([key]) => /sandbox.*snapshots/.test(key))![1];
  expect(copies).toHaveLength(3);
});
