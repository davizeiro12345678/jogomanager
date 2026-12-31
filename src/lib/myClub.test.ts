import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { CLUBS, LEAGUES } from "@/game/data/leagues";
import {
  clearMyClub,
  clubToBeReplaced,
  completeMyClub,
  DEFAULT_MY_CLUB,
  importClubPack,
  readMyClub,
  writeMyClub,
  type MyClub,
} from "./myClub";

const club = (patch: Partial<MyClub> = {}): MyClub => ({
  ...DEFAULT_MY_CLUB,
  id: "my-teste",
  name: "Teste",
  short: "TST",
  ...patch,
});
const idsOf = (league: string) => LEAGUES.find((l) => l.id === league)!.clubs.map((c) => c.id);
let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    },
  });
});
afterEach(() => {
  clearMyClub();
  vi.unstubAllGlobals();
});

it("takes the place of the announced club when a copied club goes to another league", () => {
  const [brazil, england] = [idsOf("bra"), idsOf("eng")];
  writeMyClub(club({ leagueId: "bra" }));
  const copy = readMyClub()!;
  expect(copy.replaced?.league).toBe("bra");
  clearMyClub();
  expect(idsOf("bra")).toEqual(brazil);

  const leaves = clubToBeReplaced("eng")!;
  // The copy still remembers the Brazilian club that made room for it.
  writeMyClub({ ...copy, leagueId: "eng" });
  expect(idsOf("eng")).toHaveLength(england.length);
  expect(idsOf("eng")).not.toContain(leaves.id);
  expect(readMyClub()!.replaced?.id).toBe(leaves.id);
  clearMyClub();
  expect(idsOf("eng")).toEqual(england);
});

it("keeps giving the place back to the club it came from after the game is reopened", () => {
  const first = writeMyClub(club());
  clearMyClub();
  // A weaker club appears meanwhile; the save must not change who left.
  expect(writeMyClub(first).replaced?.id).toBe(first.replaced?.id);
});

it("gives the club a name even while its league has not arrived yet", () => {
  writeMyClub(club({ leagueId: "league-from-the-catalogue" }));
  expect(CLUBS["my-teste"]).toMatchObject({ name: "Teste", strength: 70 });
  clearMyClub();
  expect(CLUBS["my-teste"]).toBeUndefined();
});

it("completes a club that arrives from a file or a save, and refuses what is not one", () => {
  expect(completeMyClub({ id: "my-a", name: "A", leagueId: "bra", strength: 9999 })).toMatchObject({
    id: "my-a",
    short: "",
    strength: 99,
    stadium: DEFAULT_MY_CLUB.stadium,
  });
  // A club without a name is not a club: there would be nothing to call it.
  for (const broken of [null, "x", 1, [], {}, { id: "my-a" }, { name: "" }, { name: 3 }])
    expect(completeMyClub(broken)).toBeNull();
  expect(importClubPack('{"format":"manager3d.club","club":{"name":"Meu Clube"}}')).toMatchObject({
    id: "my-meu-clube",
    name: "Meu Clube",
    leagueId: "bra",
  });
  expect(importClubPack('{"format":"other","club":{"name":"x"}}')).toBeNull();
});
