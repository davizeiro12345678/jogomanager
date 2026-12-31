import { beforeEach, expect, it, vi } from "vitest";

/** One mounted component: every state and ref keeps its place between renders. */
const cells = vi.hoisted(() => ({ list: [] as unknown[], at: 0 }));
vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const at = cells.at++;
    if (!(at in cells.list)) cells.list[at] = initial;
    return [cells.list[at], (next: unknown) => (cells.list[at] = next)];
  },
  useRef: (initial: unknown) => {
    const at = cells.at++;
    return (cells.list[at] ??= { current: initial });
  },
  useEffect: (effect: () => void) => void effect(),
}));

const store = vi.hoisted(() => ({
  career: null as unknown,
  status: "",
  sync: "synced",
  calls: [] as string[],
  resetOk: true,
  createOk: true,
}));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({
    career: store.career,
    status: store.status || (store.career ? "ready" : "empty"),
    sync: store.sync,
    retry: vi.fn(),
    reset: async () => {
      store.calls.push("reset");
      if (!store.resetOk) return { ok: false, reason: "lock_unavailable" };
      store.career = null;
      return { ok: true };
    },
    create: async (next: unknown) => {
      store.calls.push("create");
      if (store.createOk) store.career = next;
      return store.createOk;
    },
  }),
}));
vi.mock("@/game/career", () => ({ initCareer: vi.fn() }));
const world = vi.hoisted(() => ({ active: "old" }));
vi.mock("@/lib/world", () => ({
  startWorldForNewCareer: vi.fn(() => (world.active = "new")),
  switchWorld: vi.fn((id: string) => (world.active = id)),
}));
vi.mock("@/lib/world-scope", () => ({ activeWorldId: () => world.active }));
vi.mock("@/lib/career-analytics-id", () => ({ startCareerAnalyticsId: vi.fn() }));

import type { CareerState } from "@/game/types";
import { useCareerStart } from "./useCareerStart";

/** Draws the screen again with what the last press left behind. */
function useScreen() {
  cells.at = 0;
  return useCareerStart();
}
const render = useScreen;
const build = (id: string) => () => ({ clubId: id }) as CareerState;

beforeEach(() => {
  world.active = "old";
  cells.list = [];
  Object.assign(store, {
    career: null,
    status: "",
    sync: "synced",
    calls: [],
    resetOk: true,
    createOk: true,
  });
});

it("starts at once when there is no career to lose", async () => {
  expect(await render().start(build("new"))).toBe(true);
  expect(store.calls).toEqual(["create"]);
});

it("leaves a saved career alone until the person agrees to replace it", async () => {
  store.career = { clubId: "saved" };
  expect(render().allowed).toBe(false);
  expect(await render().start(build("new"))).toBe(false);
  expect(store.calls).toEqual([]);
  render().setReplace(true);
  expect(await render().start(build("new"))).toBe(true);
  expect(store.calls).toEqual(["reset", "create"]);
});

it("spends the agreement, so a second press cannot delete the new career", async () => {
  store.career = { clubId: "saved" };
  render().setReplace(true);
  await render().start(build("new"));
  expect(render().replace).toBe(false);
  expect(await render().start(build("another"))).toBe(false);
  expect(store.career).toEqual({ clubId: "new" });
});

it("creates nothing when the old career could not be removed", async () => {
  store.career = { clubId: "saved" };
  store.resetOk = false;
  render().setReplace(true);
  expect(await render().start(build("new"))).toBe(false);
  expect(store.calls).toEqual(["reset"]);
  expect(render().failure).toBe("replace");
  expect(store.career).toEqual({ clubId: "saved" });
});

it("loses nothing when the new career cannot be put together", async () => {
  store.career = { clubId: "saved" };
  render().setReplace(true);
  // The club is not in the new world, or there is no room to store it.
  const started = render().start(({ startWorldForNewCareer }) => {
    startWorldForNewCareer("gone");
    throw new Error("no such club");
  });
  expect(await started).toBe(false);
  expect(store.calls).toEqual([]);
  expect(store.career).toEqual({ clubId: "saved" });
  expect(world.active).toBe("old");
  expect(render().failure).toBe("prepare");
});

it("gives the saved career its world back when it could not be removed", async () => {
  store.career = { clubId: "saved" };
  store.resetOk = false;
  render().setReplace(true);
  await render().start(({ startWorldForNewCareer }) => {
    startWorldForNewCareer("new");
    return build("new")();
  });
  expect(world.active).toBe("old");
});

it("waits while the saved career is still being sent or read", async () => {
  store.sync = "syncing";
  expect(await render().start(build("new"))).toBe(false);
  store.sync = "synced";
  store.status = "loading";
  expect(await render().start(build("new"))).toBe(false);
  expect(store.calls).toEqual([]);
});

it("touches nothing when the way to create a career does not arrive", async () => {
  store.career = { clubId: "saved" };
  render().setReplace(true);
  const started = render().start(build("new"), () => Promise.reject(new Error("offline")));
  expect(await started).toBe(false);
  expect(store.calls).toEqual([]);
  expect(render().failure).toBe("prepare");
});
