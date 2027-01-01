import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

/** The backend as it is: every club still filed under the league it had in October 2026. */
type Row = Record<string, string | number | null>;
let competitions: Row[];
let clubs: Row[];
const request = vi.fn<typeof fetch>();
const stored = new Map<string, string>();

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient("https://football-fixture.supabase.co", "sb_publishable_fixture", {
      global: { fetch: (input, init) => globalThis.fetch(input, init) },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
});

const club = (id: string, competition: string, name: string): Row => ({
  id,
  competition_id: competition,
  name,
  short_name: name.slice(0, 3).toUpperCase(),
  primary_color: "#123456",
  secondary_color: "#ffffff",
  strength: 60,
  crest_url: `https://media.example/${id}.png`,
  city: "Cidade",
  country: null,
  founded: 1900,
});
const competition = (id: string, kind = "league"): Row => ({
  id,
  name: `Competição ${id}`,
  country: "Turkey",
  flag: "",
  logo_url: null,
  kind,
});

function answer(input: RequestInfo | URL): Response {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const isClubs = url.pathname.endsWith("/clubs");
  const column = isClubs ? "competition_id" : "id";
  let rows = isClubs ? clubs : competitions;
  for (const value of url.searchParams.getAll(column)) {
    const list = /^in\.\((.*)\)$/.exec(value)?.[1]?.split(",");
    if (list) rows = rows.filter((row) => list.includes(String(row[column])));
  }
  const after = url.searchParams
    .getAll("id")
    .find((value) => value.startsWith("gt."))
    ?.slice(3);
  return Response.json(
    [...rows]
      .sort((a, b) => (String(a["id"]) < String(b["id"]) ? -1 : 1))
      .filter((row) => !after || String(row["id"]) > after)
      .slice(0, Number(url.searchParams.get("limit") ?? 1000)),
  );
}

async function world() {
  const { loadMoreLeagues } = await import("@/game/data/more-leagues");
  await loadMoreLeagues();
  const [data, catalog, career, options, pickers] = await Promise.all([
    import("@/game/data/leagues"),
    import("./db-catalog"),
    import("@/game/career"),
    import("./league-options"),
    import("./new-career-catalog"),
  ]);
  return { ...data, ...catalog, ...career, ...options, ...pickers };
}

beforeEach(async () => {
  vi.resetModules();
  stored.clear();
  request.mockReset().mockImplementation(async (input) => answer(input));
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("window", { dispatchEvent: vi.fn() });
  vi.stubGlobal("localStorage", {
    get length() {
      return stored.size;
    },
    key: (index: number) => [...stored.keys()][index] ?? null,
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const { LEGACY_LEAGUES } = await import("@/game/data/leagues");
  competitions = LEGACY_LEAGUES.map((league) => competition(league.id));
  clubs = LEGACY_LEAGUES.flatMap((league) =>
    league.clubs.map((entry) => club(entry.id, league.id, entry.name)),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the backend completes the leagues and never fills them", () => {
  it("keeps the size and order of every bundled league when old memberships arrive", async () => {
    // A club only the backend knows, filed under a bundled league.
    clubs.push(club("hkg_999999", "hkg", "Só no banco"));
    const game = await world();
    const before = game.LEAGUES.map((league) => [league.id, league.clubs.map((c) => c.id)]);
    await game.loadDbCatalog();
    expect(game.LEAGUES.map((league) => [league.id, league.clubs.map((c) => c.id)])).toEqual(
      before,
    );
    expect(game.CLUBS["bay"]?.crestUrl).toBe("https://media.example/bay.png");
    // A season that began with it still finds its name.
    expect(game.CLUBS["hkg_999999"]?.name).toBe("Só no banco");
  });

  it.each([
    ["ger", 18],
    ["ger2", 18],
    ["fra", 18],
    ["eng", 20],
    ["bra", 20],
  ])("a career in %s plays against %i clubs, each one once", async (id, size) => {
    const game = await world();
    await game.loadDbCatalog();
    const league = game.getLeague(id);
    expect(league.clubs).toHaveLength(size);
    expect(new Set(league.clubs.map((c) => c.sourceTeamId ?? c.id)).size).toBe(size);
    if (id === "ger")
      expect(league.clubs.filter((c) => /bayern/i.test(c.name)).map((c) => c.name)).toHaveLength(1);
    const { fixtures } = game.initCareer(id, league.clubs[0]!.id, "Treinador");
    expect(fixtures).toHaveLength(size * (size - 1));
  });

  it("offers no cup, friendly, national side or partial copy of a league", async () => {
    for (const [id, kind, size] of [
      ["af45", "national_cup", 848],
      ["af1", "continental", 48],
      ["af667", "league", 2_096], // Friendlies, filed as a league.
      ["af39", "league", 11], // The Premier League again, incomplete.
      ["af205", "league", 60],
      ["af423", "league", 16], // Burkina Faso, whole.
      ["af566", "league", 9], // Burundi, with seven clubs missing.
    ] as const) {
      competitions.push(competition(id, kind));
      for (let i = 0; i < size; i++) clubs.push(club(`${id}_${i}`, id, `${id} ${i}`));
    }
    const game = await world();
    await game.loadDbCatalog();
    expect(game.newCareerLeagues().flatMap((l) => (/^af/.test(l.id) ? [l.id] : []))).toEqual([
      "af423",
    ]);
    // Old saves may name any of them; the browser must still have room for the saves themselves.
    expect(stored.get("db-catalog-v4")!.length).toBeLessThan(2_000_000);
  });
});

describe("a career that already plays in a league no longer offered", () => {
  beforeEach(() => {
    competitions.push(competition("af205"));
    for (let i = 0; i < 20; i++) clubs.push(club(`af_${i}`, "af205", `Clube turco ${i}`));
  });

  it("opens with its own clubs, stays out of the pickers and works offline later", async () => {
    let game = await world();
    await game.loadDbCatalog();
    expect(game.LEAGUES.some((league) => league.id === "af205")).toBe(false);
    expect(await game.ensureImportedLeague("af205")).toBe(true);
    expect(game.getLeague("af205").clubs).toHaveLength(20);
    const career = game.initCareer("af205", "af_3", "Treinador");
    expect(career.fixtures).toHaveLength(380);
    expect(game.newCareerLeagues().some((league) => league.id === "af205")).toBe(false);
    expect(
      game
        .leagueOptionGroups(game.LEAGUES, "pt-BR")
        .flatMap((group) => group.leagues)
        .some((league) => league.id === "af205"),
    ).toBe(false);

    vi.resetModules();
    request.mockRejectedValue(new Error("offline"));
    game = await world();
    await game.loadDbCatalog();
    expect(game.getLeague("af205").clubs).toHaveLength(20);
    expect(await game.ensureImportedLeague("af205")).toBe(true);
  });

  it("is fetched when the save asks for it, even without the catalogue having loaded", async () => {
    const game = await world();
    game.getLeague("af205");
    await vi.waitFor(() => expect(game.getLeague("af205").id).toBe("af205"));
    // The daily refresh keeps it.
    await game.loadDbCatalog();
    expect(game.getLeague("af205").clubs).toHaveLength(20);
    expect(JSON.parse(stored.get("db-catalog-v4")!).kept).toEqual(["af205"]);
  });

  it("is kept when the daily refresh was already on its way", async () => {
    const game = await world();
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    request.mockImplementation(async (input) => {
      const kept = answer(input);
      if (!decodeURIComponent(String(input)).includes("af205")) await gate;
      return kept;
    });
    const refresh = game.loadDbCatalog();
    await vi.waitFor(() => expect(request).toHaveBeenCalled(), { timeout: 5000 });
    expect(await game.ensureImportedLeague("af205")).toBe(true);
    release();
    await refresh;
    const saved = JSON.parse(stored.get("db-catalog-v4")!);
    expect(saved.kept).toEqual(["af205"]);
    expect(saved.leagues.some(([id]: [string]) => id === "af205")).toBe(true);
  });

  it("says so when the league cannot be read, instead of opening another one", async () => {
    request.mockRejectedValue(new Error("offline"));
    const game = await world();
    expect(await game.ensureImportedLeague("af205")).toBe(false);
    expect(await game.ensureImportedLeague("nada")).toBe(false);
  });
});
