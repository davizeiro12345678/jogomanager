import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { acceptOffer, advanceWeek, createAthlete } from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";

type Row = { state: PlayerCareerState; revision: number; deleted: boolean };
type Cell = { value?: unknown; deps?: unknown[]; off?: (() => void) | void };

/** Enough of React for hooks that use state, refs, callbacks and effects. */
const h = vi.hoisted(() => ({
  user: "user-1" as string | null,
  cells: [] as Cell[],
  at: 0,
  dirty: false,
  effects: [] as (() => void)[],
  cloud: new Map<number, Row>(),
  calls: [] as string[],
  beforeAnswer: null as null | (() => Promise<void>),
}));
const same = (a: unknown[] | undefined, b: unknown[]) =>
  !!a && a.length === b.length && a.every((value, at) => Object.is(value, b[at]));

vi.mock("react", () => ({
  useState: (initial: unknown) => {
    const cell = (h.cells[h.at++] ??= { value: initial });
    const set = (next: unknown) => {
      const value =
        typeof next === "function" ? (next as (now: unknown) => unknown)(cell.value) : next;
      if (Object.is(value, cell.value)) return;
      cell.value = value;
      h.dirty = true;
    };
    return [cell.value, set];
  },
  useRef: (current: unknown) => (h.cells[h.at++] ??= { value: { current } }).value,
  useCallback: (value: unknown, deps: unknown[]) => {
    const at = h.at++;
    if (!same(h.cells[at]?.deps, deps)) h.cells[at] = { value, deps };
    return h.cells[at]!.value;
  },
  useEffect: (effect: () => (() => void) | void, deps: unknown[]) => {
    const cell = (h.cells[h.at++] ??= {});
    if (same(cell.deps, deps)) return;
    cell.deps = deps;
    h.effects.push(() => {
      cell.off?.();
      cell.off = effect();
    });
  },
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => h.user }));

/** PostgreSQL's jsonb gives the keys back in its own order: the shortest first. */
function jsonb<T>(value: T): T {
  if (Array.isArray(value)) return value.map(jsonb) as T;
  if (!value || typeof value !== "object") return value;
  const keys = Object.keys(value).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
  return Object.fromEntries(keys.map((key) => [key, jsonb(value[key as keyof T])])) as T;
}

/** The answers of `mutate_player_career`, after the same validation as the server function. */
vi.mock("@/lib/player-career.functions", async () => {
  const { AthleteDeleteSchema, AthleteMutationSchema } = await import("@/lib/player-career-schema");
  const isLater = (next: PlayerCareerState, now: PlayerCareerState) =>
    next.season > now.season || (next.season === now.season && next.week >= now.week);
  return {
    saveAthleteCloud: async ({ data }: { data: unknown }) => {
      const input = AthleteMutationSchema.parse(structuredClone(data));
      const state = input.state as unknown as PlayerCareerState;
      const row = h.cloud.get(input.slot);
      h.calls.push(`save ${state.name}`);
      const accepted =
        input.expectedRevision === 0
          ? !row
          : row?.revision === input.expectedRevision &&
            (row.deleted || (row.state.seed === state.seed && isLater(state, row.state)));
      if (!accepted) return { status: "conflict", revision: row?.revision ?? 0 };
      const revision = (row?.revision ?? 0) + 1;
      h.cloud.set(input.slot, { state: jsonb(state), revision, deleted: false });
      return { status: "applied", revision };
    },
    deleteAthleteCloud: async ({ data }: { data: unknown }) => {
      const input = AthleteDeleteSchema.parse(data);
      const row = h.cloud.get(input.slot);
      h.calls.push("delete");
      if ((row?.revision ?? 0) !== input.expectedRevision)
        return { status: "conflict", revision: row?.revision ?? 0 };
      const revision = input.expectedRevision + 1;
      h.cloud.set(input.slot, { state: row?.state ?? ({} as never), revision, deleted: true });
      return { status: "applied", revision };
    },
    loadAthletesCloud: async () => {
      const rows = [...h.cloud].map(([slot, row]) => ({
        slot,
        state: JSON.stringify(row.state),
        revision: row.revision,
        deleted: row.deleted,
        updatedAt: "",
      }));
      await h.beforeAnswer?.();
      return rows;
    },
  };
});

const stored = new Map<string, string>();
const disk = { full: false };
const network = { onLine: true };
vi.stubGlobal("window", {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (disk.full) throw new DOMException("full", "QuotaExceededError");
      stored.set(key, value);
    },
    removeItem: (key: string) => void stored.delete(key),
  },
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  setInterval: () => 0,
  clearInterval: () => undefined,
});
vi.stubGlobal("navigator", network);
afterAll(() => vi.unstubAllGlobals());

import * as store from "@/lib/player-career-store";
import { useAthlete, useAthleteSlots } from "./useAthlete";

/** Opens a page with the hook on it and lets everything it started finish. */
async function open<T>(hook: () => T) {
  h.cells = [];
  let view: T;
  const render = () => {
    h.at = 0;
    h.dirty = false;
    view = hook();
    const effects = h.effects;
    h.effects = [];
    effects.forEach((effect) => effect());
  };
  const settle = async () => {
    for (let turn = 0; turn < 20; turn++) {
      await new Promise((resolve) => setTimeout(resolve));
      if (h.dirty) render();
    }
    return view;
  };
  render();
  return { view: await settle(), settle };
}
const openCareer = () => open(() => useAthlete(1));
const openList = () => open(() => useAthleteSlots());

const athlete = (name = "Rafa Lima", createdAt = 1_700_000_000_000) =>
  createAthlete(
    {
      slot: 1,
      name,
      nickname: "",
      nation: "Brasil",
      hometown: "Recife",
      position: "ATA",
      foot: "direito",
      heightCm: 180,
      build: "atletico",
      personality: "profissional",
      origin: "base",
      appearance: { skin: 0, hair: 0, hairColor: 0, beard: 0, boots: 0 },
      shirtNumber: 9,
      clubId: "fla",
    },
    createdAt,
  );
const play = (state: PlayerCareerState) =>
  advanceWeek(state, { focus: ["tecnico", "fisico"], intensity: "normal" }, state.updatedAt + 1);
const save = (state: PlayerCareerState) =>
  store.queueAthleteSave(store.writeAthlete(state, "user-1")!, "user-1");
/** What another device of the same account did. */
function elsewhere(state: PlayerCareerState) {
  const row = h.cloud.get(1)!;
  h.cloud.set(1, { state: jsonb(state), revision: row.revision + 1, deleted: false });
}

beforeEach(() => {
  h.user = "user-1";
  h.cloud.clear();
  h.calls = [];
  h.beforeAnswer = null;
  stored.clear();
  disk.full = false;
  network.onLine = true;
});

describe("an athlete kept in the account", () => {
  it("is not in conflict with its own copy, whatever the order of the fields", async () => {
    save(play(athlete()));
    await openCareer();
    expect(h.cloud.get(1)?.revision).toBe(1);
    const { view } = await openCareer();
    expect(view).toMatchObject({ syncConflict: false, syncError: false });
    expect((await openList()).view.error).toBeNull();
  });

  it("keeps the club that lent the athlete", async () => {
    const state = athlete();
    state.offers = [{ id: "loan", clubId: "pal", salary: 9000, years: 1, loan: true }];
    save(acceptOffer(state, "loan", 2));
    await openCareer();
    expect(h.cloud.get(1)?.state.loanFrom).toMatchObject({ clubId: "fla", leagueId: "bra" });
    expect((await openCareer()).view.syncConflict).toBe(false);
  });

  it.each(["career", "list"])(
    "catches up with the weeks played on another device: %s",
    async (page) => {
      const first = athlete();
      save(first);
      await openCareer();
      const ahead = play(play(first));
      elsewhere(ahead);
      if (page === "career") {
        const { view } = await openCareer();
        expect(view).toMatchObject({ syncConflict: false, syncError: false });
        expect(view.state?.week).toBe(3);
      } else {
        const { view } = await openList();
        expect(view.error).toBeNull();
        expect(view.slots?.[0]?.week).toBe(3);
      }
      expect(store.readAthlete(1, "user-1")?.week).toBe(3);
      expect(store.readAthleteCloudRevision(1, "user-1")).toBe(2);
      // And goes on from there, with nothing to resolve.
      save(play(ahead));
      expect((await openCareer()).view.syncConflict).toBe(false);
      expect(h.cloud.get(1)).toMatchObject({ revision: 3, state: { week: 4 } });
    },
  );

  it("still asks when both devices played", async () => {
    const first = athlete();
    save(first);
    await openCareer();
    elsewhere(play(play(first)));
    save(play(first));
    const { view } = await openCareer();
    expect(view.syncConflict).toBe(true);
    expect(view.state?.week).toBe(2);
  });

  it.each(["career", "list"])(
    "still asks when the last week here could not even be queued: %s",
    async (page) => {
      const first = athlete();
      save(first);
      await openCareer();
      // There was room for the athlete, not for the copy that waits to be sent.
      store.writeAthlete(play(first), "user-1");
      elsewhere(play(play(first)));
      if (page === "career") expect((await openCareer()).view.syncConflict).toBe(true);
      else expect((await openList()).view.error).toBe("conflict");
      expect(store.readAthlete(1, "user-1")?.week).toBe(2);
    },
  );

  it("still asks when the account holds an older week or another athlete", async () => {
    const first = athlete();
    save(play(first));
    await openCareer();
    elsewhere(first);
    expect((await openCareer()).view.syncConflict).toBe(true);
    elsewhere(play(play(athlete("Outro Nome"))));
    expect((await openCareer()).view.syncConflict).toBe(true);
    expect(store.readAthlete(1, "user-1")?.week).toBe(2);
  });

  it("does not take an answer older than its own last save for a conflict", async () => {
    const first = athlete();
    save(first);
    await openCareer();
    save(play(first));
    // The list was read before this save was stored, and arrives after it.
    h.beforeAnswer = () => new Promise((resolve) => setTimeout(resolve, 5));
    const { view } = await openCareer();
    expect(h.cloud.get(1)?.revision).toBe(2);
    expect(view.syncConflict).toBe(false);
  });
});

describe("a slot used again before the deletion was sent", () => {
  it("sends the new athlete after the deletion", async () => {
    save(athlete());
    await openCareer();
    network.onLine = false;
    store.queueAthleteDelete(store.deleteAthlete(1, "user-1")!, "user-1");
    const next = athlete("Novo Craque", 1_700_000_100_000);
    save(next);
    save(play(next));
    network.onLine = true;
    h.calls = [];
    const { view } = await openCareer();
    expect(h.calls).toEqual(["save Novo Craque", "delete", "save Novo Craque"]);
    expect(h.cloud.get(1)).toMatchObject({
      deleted: false,
      state: { name: "Novo Craque", week: 2 },
    });
    expect(view).toMatchObject({ syncConflict: false, syncError: false });
    expect(store.listAthleteSyncQueue("user-1").entries).toEqual([]);
  });

  it("does not delete what another device saved in the meantime", async () => {
    const first = athlete();
    save(first);
    await openCareer();
    store.queueAthleteDelete(store.deleteAthlete(1, "user-1")!, "user-1");
    save(athlete("Novo Craque", 1_700_000_100_000));
    elsewhere(play(first));
    h.calls = [];
    const { view } = await openCareer();
    expect(h.calls).not.toContain("delete");
    expect(view.syncConflict).toBe(true);
    expect(h.cloud.get(1)?.state.name).toBe("Rafa Lima");
  });
});

describe("a device with no room left", () => {
  it.each([null, "user-1"])("says that the week was not stored: account %s", async (user) => {
    h.user = user;
    const first = athlete();
    store.writeAthlete(first, user);
    const page = await openCareer();
    expect(page.view.saveFailed).toBe(false);
    disk.full = true;
    expect(page.view.commit(play(first))).toBe(false);
    let view = await page.settle();
    expect(view.saveFailed).toBe(true);
    expect(view.state?.week).toBe(2);
    disk.full = false;
    expect(view.commit(play(play(first)))).toBe(true);
    view = await page.settle();
    expect(view.saveFailed).toBe(false);
    expect(store.readAthlete(1, user)?.week).toBe(3);
  });
});

describe("the same athlete open in two tabs", () => {
  it.each([null, "user-1"])("does not lose the weeks played in the other one: %s", async (user) => {
    h.user = user;
    const first = athlete();
    store.writeAthlete(first, user);
    const page = await openCareer();
    const ahead = play(play(play(first)));
    store.writeAthlete(ahead, user);
    expect(page.view.commit(play(first))).toBe(false);
    const view = await page.settle();
    expect(store.readAthlete(1, user)?.week).toBe(4);
    expect(view.state?.week).toBe(4);
    expect(view.commit(play(ahead))).toBe(true);
    expect(store.readAthlete(1, user)?.week).toBe(5);
  });

  it("does not bring back an athlete the other one deleted", async () => {
    h.user = null;
    const first = athlete();
    store.writeAthlete(first, null);
    const page = await openCareer();
    store.deleteAthlete(1, null);
    expect(page.view.commit(play(first))).toBe(false);
    expect(store.readAthlete(1, null)).toBeNull();
    expect((await page.settle()).state).toBeNull();
  });

  it("goes on saving week after week in one tab", async () => {
    h.user = null;
    let state = athlete();
    store.writeAthlete(state, null);
    const page = await openCareer();
    for (let i = 0; i < 3; i++) {
      state = play(state);
      expect(page.view.commit(state)).toBe(true);
    }
    expect(store.readAthlete(1, null)?.week).toBe(4);
  });
});
