import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { CareerState } from "@/game/types";

/** One browser. Closing the game keeps what is stored and forgets the rest. */
let stored: Map<string, string>;
let full: boolean;
async function open() {
  vi.resetModules();
  const [world, myClub, custom, data, shared, created, catalog, career] = await Promise.all([
    import("./world"),
    import("./myClub"),
    import("./customData"),
    import("@/game/data/leagues"),
    import("@/features/editor/shared"),
    import("./created-club"),
    import("./new-career-catalog"),
    import("@/game/career"),
  ]);
  const league = (id: string) => data.LEAGUES.find((l) => l.id === id);
  return {
    ...myClub,
    ...custom,
    ...data,
    ...shared,
    ...created,
    ...catalog,
    ...career,
    world,
    league,
  };
}
vi.mock("./db-catalog", () => ({
  CATALOG_EVENT: "catalog",
  loadDbCatalog: async () => undefined,
}));

const identity = { id: "my-x", name: "Atletico Teste", short: "ATT" };
beforeEach(() => {
  stored = new Map();
  full = false;
  const window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (full) throw new Error("QuotaExceededError");
        stored.set(key, value);
      },
      removeItem: (key: string) => void stored.delete(key),
    },
  });
  vi.stubGlobal("window", window);
});
afterEach(() => vi.unstubAllGlobals());

/** What the last step of the club creator does. */
async function foundClub() {
  const game = await open();
  game.world.default();
  game.world.startWorldForNewCareer(identity.id);
  const createdClub = game.writeMyClub({ ...game.DEFAULT_MY_CLUB, ...identity });
  const career: CareerState = {
    ...game.initCareer("bra", identity.id, "Teste"),
    createdClub,
  };
  return { game, career };
}

it("keeps the editor's changes to the created club after the game is reopened", async () => {
  const { game } = await foundClub();
  game.applyEdit(() =>
    game.upsertClub({
      ...identity,
      name: "Novo Nome",
      primary: "#ff0000",
      secondary: "",
      force: 84,
    }),
  );
  game.applyEdit(() =>
    game.upsertCompetition({
      id: "copa",
      name: "Copa",
      country: "Brasil",
      clubIds: [identity.id, "fla"],
      format: "pontos-corridos",
      relegated: 0,
      continentalSlots: 0,
    }),
  );
  const seen = ({ CLUBS, league }: Awaited<ReturnType<typeof open>>) => ({
    club: CLUBS[identity.id],
    cup: league("custom-copa")?.clubs.map((c) => c.id),
  });
  const before = seen(game);
  expect(before.club).toMatchObject({ name: "Novo Nome", primary: "#ff0000", strength: 84 });

  const again = await open();
  again.world.default();
  expect(seen(again)).toEqual(before);
});

it("brings the created club inside the save to a device that never saw it", async () => {
  const { career } = await foundClub();
  const save = JSON.parse(JSON.stringify(career)) as CareerState;
  stored.clear();
  const phone = await open();
  phone.world.default();
  expect(phone.CLUBS[identity.id]).toBeUndefined();
  expect(await phone.openCreatedClub(save)).toBe(save);
  expect(phone.CLUBS[identity.id]).toMatchObject({ name: "Atletico Teste", strength: 70 });
  expect(phone.league("bra")!.clubs.map((c) => c.id)).toContain(identity.id);
  expect(phone.league("bra")!.clubs).toHaveLength(20);

  // The next visit finds it in the browser.
  const later = await open();
  later.world.default();
  expect(later.CLUBS[identity.id]?.name).toBe("Atletico Teste");
});

it("shows the created club even when the device has no room to store it", async () => {
  const { career } = await foundClub();
  stored.clear();
  full = true;
  const phone = await open();
  await phone.openCreatedClub(career);
  expect(phone.CLUBS[identity.id]?.name).toBe("Atletico Teste");
});

it("puts the stored club in a save made before the club travelled with it", async () => {
  const { game, career } = await foundClub();
  const { createdClub, ...old } = career;
  expect((await game.openCreatedClub(old as CareerState)).createdClub).toEqual(createdClub);
  // Another career on the same device never had that club.
  const other = { ...old, clubId: "ars", fixtures: [], leagueClubs: {} } as unknown as CareerState;
  expect(await game.openCreatedClub(other)).toBe(other);
});

it("does not take the place of another career's club on a shared device", async () => {
  const { career } = await foundClub();
  stored.clear();
  const shared = await open();
  shared.world.startWorldForNewCareer("my-outro");
  shared.writeMyClub({ ...shared.DEFAULT_MY_CLUB, id: "my-outro", name: "Outro", short: "OUT" });
  await shared.openCreatedClub(career);
  expect(shared.readMyClub()?.id).toBe(identity.id);
  expect([...stored.values()].some((text) => text.includes('"my-outro"'))).toBe(true);
  expect(shared.league("bra")!.clubs).toHaveLength(20);
});

it("ignores a created club that is not one", async () => {
  const { game, career } = await foundClub();
  for (const createdClub of ["x", 3, {}, { name: 4 }]) {
    const save = { ...career, createdClub } as unknown as CareerState;
    expect(await game.openCreatedClub(save)).toBe(save);
  }
});

it("offers a new career only the leagues and clubs that it will find", async () => {
  const fresh = await open();
  const official = structuredClone(fresh.LEAGUES);
  const { game } = await foundClub();
  game.applyEdit(() =>
    game.upsertClub({
      id: "fla",
      name: "Meu Time",
      short: "MEU",
      primary: "",
      secondary: "",
      force: 95,
    }),
  );
  game.applyEdit(() =>
    game.upsertCompetition({
      id: "liga",
      name: "Superliga",
      country: "Europa",
      clubIds: ["ars", "fla"],
      format: "pontos-corridos",
      relegated: 0,
      continentalSlots: 0,
    }),
  );
  expect(game.LEAGUES).not.toEqual(official);
  expect(game.newCareerLeagues()).toEqual(official);
  // The open career keeps its own world.
  expect(game.CLUBS["fla"]?.name).toBe("Meu Time");
  expect(game.CLUBS[identity.id]?.name).toBe("Atletico Teste");
});

it("keeps the size of the league when the daily catalogue brings the replaced club back", async () => {
  const { game } = await foundClub();
  const league = game.league("bra")!;
  const { replaced } = game.readMyClub()!;
  game.applyEdit(() =>
    game.upsertClub({ ...identity, name: "Novo Nome", primary: "", secondary: "", force: 84 }),
  );
  const places = league.clubs.map((club) => club.id);
  const refresh = () => {
    league.clubs.push(game.CLUBS[replaced!.id]!);
    window.dispatchEvent(new Event("catalog"));
  };
  refresh();
  refresh();
  expect(league.clubs.map((club) => club.id)).toEqual(places);
  expect(game.CLUBS[identity.id]).toMatchObject({ name: "Novo Nome", strength: 84 });
  // Another career still gets that club back.
  game.world.startWorldForNewCareer("fla");
  expect(league.clubs.map((club) => club.id)).toEqual(
    places.map((id) => (id === identity.id ? replaced!.id : id)),
  );
});

it("refuses to open a career whose league or club is not in the game", async () => {
  const game = await open();
  expect(() => game.initCareer("custom-liga", "ars", "Teste")).toThrow();
  expect(() => game.initCareer("bra", "my-gone", "Teste")).toThrow();
});

it.each(["its own club", "no created club"])(
  "gives the open career its world back when an imported one is refused: %s",
  async (kind) => {
    const { game, career } = await foundClub();
    if (kind === "no created club") {
      game.clearMyClub();
      game.world.applyWorld();
    }
    const clubs = Object.keys(game.CLUBS).sort();
    const league = [...game.league("bra")!.clubs.map((club) => club.id)].sort();
    const kept = game.readMyClub();

    const goBack = game.world.rememberWorld();
    const other = { ...game.DEFAULT_MY_CLUB, id: "my-y", name: "Outro Clube", short: "OUT" };
    await game.openCreatedClub({ ...career, clubId: "my-y", createdClub: other });
    expect(game.CLUBS["my-y"]).toBeDefined();

    goBack();
    expect(Object.keys(game.CLUBS).sort()).toEqual(clubs);
    expect(
      game
        .league("bra")!
        .clubs.map((club) => club.id)
        .sort(),
    ).toEqual(league);
    expect(game.readMyClub()).toEqual(kept);
  },
);
