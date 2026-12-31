import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({
  room: {} as Record<string, unknown>,
  writes: [] as Record<string, unknown>[],
  clock: 0,
  user: "",
}));

/** One row behind the filters of the client, so that a claim is really a compare-and-swap. */
function table(name: string) {
  const tests: ((row: Row) => boolean)[] = [];
  let patch: Row | null = null;
  const row = () => (name === "match_room_secrets" ? { room_id: "", seed: "s" } : db.room);
  const run = async () => {
    if (name === "match_room_secrets") return { data: row(), error: null };
    if (!tests.every((test) => test(db.room))) return { data: null, error: null };
    if (patch) {
      db.room = { ...db.room, ...patch, updated_at: new Date(db.clock++).toISOString() };
      db.writes.push(patch);
    }
    return { data: { ...db.room }, error: null };
  };
  const query = {
    select: () => query,
    update: (next: Row) => ((patch = next), query),
    delete: () => query,
    eq: (column: string, value: unknown) => (tests.push((r) => r[column] === value), query),
    not: (column: string) => (tests.push((r) => r[column] !== null), query),
    or: () => (tests.push((r) => r["status"] === "live"), query),
    maybeSingle: run,
    then: (done: (value: unknown) => unknown) => run().then(done),
  };
  return query;
}
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: table } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("./match-aux-client.server", () => ({
  matchAuxEnabled: () => false,
  simulateOnMatchAux: vi.fn(),
}));
vi.mock("@/game/data/more-leagues", () => ({ loadMoreLeagues: () => Promise.resolve() }));
vi.mock("@/game/data/leagues", () => ({ CLUBS: { alfa: {}, beta: {} } }));
vi.mock("@/game/quickMatch", () => ({ buildTeamSetup: (id: string) => ({ id }) }));
vi.mock("@/game/sim", () => ({
  LIVE_MATCH_CLOCK_SCALE: 6,
  MATCH_SIMULATION_STEP: 1 / 30,
  MATCH_SIMULATION_TICK_LIMIT: 1000,
  MatchSim: class {
    finished = false;
    stats = { home: { goals: 2 }, away: { goals: 1 } };
    #steps = 0;
    step() {
      this.finished = ++this.#steps > 300;
    }
    minute = () => 93;
  },
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      validator: () => builder,
      handler: (handle: (args: unknown) => unknown) => (args: { data: unknown }) =>
        handle({ ...args, context: { userId: db.user } }),
    };
    return builder;
  },
}));
import { finishMatchRoom, startMatchRoom } from "./multiplayer.functions";

const finishAs = (user: string) => {
  db.user = user;
  return finishMatchRoom({ data: { roomId: "room" } });
};

beforeEach(() => {
  db.writes = [];
  db.clock = Date.now();
  db.room = {
    id: "room",
    host_id: "host",
    guest_id: "guest",
    host_club: "alfa",
    guest_club: "beta",
    server_seeded: true,
    settlement_authority: "legacy",
    status: "live",
    state: {},
    updated_at: new Date(db.clock).toISOString(),
  };
});

describe("asking for the official score", () => {
  it.each(["host", "guest"])("publishes the server's score when the %s asks", async (user) => {
    await expect(finishAs(user)).resolves.toEqual({ ok: true });
    expect(db.room).toMatchObject({ status: "done", minute: 93, state: { hg: 2, ag: 1 } });
  });

  it("publishes once when both players ask at the same time", async () => {
    const answers = await Promise.all([finishAs("guest"), finishAs("host")]);
    expect(answers).toContainEqual({ ok: true });
    expect(answers).toContainEqual({ ok: false, reason: "settling" });
    expect(db.writes.filter((write) => write["status"] === "settling")).toHaveLength(1);
    expect(db.writes.filter((write) => write["status"] === "done")).toHaveLength(1);
  });

  it.each(["host", "guest"])("waits for the full time when the %s asks early", async (user) => {
    const minutesAgo = (value: number) => new Date(Date.now() - value * 60_000).toISOString();
    db.room["state"] = { kickoff: minutesAgo(1) };
    await expect(finishAs(user)).resolves.toEqual({ ok: false, reason: "too_early" });
    expect(db.writes).toEqual([]);
    db.room["state"] = { kickoff: minutesAgo(15) };
    await expect(finishAs(user)).resolves.toEqual({ ok: true });
    expect(db.room["state"]).toEqual({ hg: 2, ag: 1 });
  });

  it("knows the kick-off from the server's own start", async () => {
    db.room["status"] = "ready";
    db.user = "host";
    await expect(startMatchRoom({ data: { roomId: "room" } })).resolves.toMatchObject({ ok: true });
    await expect(finishAs("guest")).resolves.toEqual({ ok: false, reason: "too_early" });
    expect(db.room["status"]).toBe("live");
  });

  it("refuses anyone else, and leaves rooms of the match authority alone", async () => {
    await expect(finishAs("stranger")).resolves.toEqual({ ok: false, reason: "not_participant" });
    db.room["settlement_authority"] = "websocket";
    await expect(finishAs("guest")).resolves.toEqual({ ok: false, reason: "authority_only" });
    expect(db.writes).toEqual([]);
  });
});
