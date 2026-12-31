import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { crestStyleFor } from "@/game/customStyle";
import { CLUBS, LEAGUES } from "@/game/data/leagues";
import {
  importCustomJson,
  readCustom,
  removeClub,
  removeCompetition,
  revertCustomWorld,
  upsertClub,
  upsertCompetition,
} from "@/lib/customData";
import { applyEdit, clampNumber, pickFor } from "./shared";

const crest = { shape: "round", pattern: "solid", emblem: "ball", founded: 1900 } as const;
const renamed = {
  id: "fla",
  name: "Meu Time",
  short: "MEU",
  primary: "#112233",
  secondary: "#ffffff",
};
let stored: Map<string, string>;
let room: number;

beforeEach(() => {
  stored = new Map([["manager3d.custom.v1", '{"clubs":{},"players":[],"competitions":[]}']]);
  room = Number.POSITIVE_INFINITY;
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => {
        const others = [...stored].filter(([other]) => other !== key);
        if (others.reduce((sum, [, text]) => sum + text.length, value.length) > room)
          throw new Error("QuotaExceededError");
        stored.set(key, value);
      },
      removeItem: (key: string) => stored.delete(key),
    },
  });
});
afterEach(() => {
  revertCustomWorld();
  vi.unstubAllGlobals();
});

it("gives the official club back as soon as its edit is removed", () => {
  const official = { ...CLUBS["fla"]! };
  expect(applyEdit(() => upsertClub({ ...renamed, crest }))).toBe(true);
  expect(CLUBS["fla"]).toMatchObject({ name: "Meu Time", primary: "#112233" });
  expect(crestStyleFor("fla")).toEqual(crest);
  applyEdit(() => removeClub("fla"));
  expect(CLUBS["fla"]).toEqual(official);
  expect(crestStyleFor("fla")).toBeUndefined();
});

it("takes a removed competition out of the league list", () => {
  const league = () => LEAGUES.find(({ id }) => id === "custom-comp-x");
  applyEdit(() =>
    upsertCompetition({
      id: "comp-x",
      name: "Minha Liga",
      country: "Brasil",
      clubIds: ["fla", "pal"],
      format: "pontos-corridos",
      relegated: 0,
      continentalSlots: 0,
    }),
  );
  expect(league()?.clubs).toHaveLength(2);
  applyEdit(() => removeCompetition("comp-x"));
  expect(league()).toBeUndefined();
});

it("says when an edit did not fit on the device", () => {
  room = 60;
  expect(applyEdit(() => upsertClub({ ...renamed, badge: "x".repeat(500) }))).toBe(false);
  expect(readCustom().clubs).toEqual({});
});

it("never lets an edit that was refused show up in the next read", () => {
  // Nothing stored: every reader gets the same answer, so nobody may change it.
  stored.clear();
  room = 0;
  const before = readCustom();
  expect(upsertClub(renamed)).toBe(false);
  expect(removeClub("fla")).toBe(false);
  expect(readCustom()).toBe(before);
  expect(before).toEqual({ clubs: {}, players: [], competitions: [] });
});

it("never erases the older copies to make room for an edit", () => {
  const copies = JSON.stringify([{ version: 1, data: "x".repeat(400) }]);
  stored.set("manager3d.custom.snapshots.v1", copies);
  room = 500;
  expect(applyEdit(() => upsertClub(renamed))).toBe(false);
  expect(stored.get("manager3d.custom.snapshots.v1")).toBe(copies);
  expect(readCustom().clubs).toEqual({});
});

it("saves the edit even when the copy of the previous version does not fit", () => {
  applyEdit(() => upsertClub(renamed));
  // Room for the longer name, not for one more copy of everything.
  room = [...stored.values()].reduce((sum, text) => sum + text.length, 10);
  expect(applyEdit(() => upsertClub({ ...renamed, name: "Outro Nome" }))).toBe(true);
  expect(readCustom().clubs["fla"]?.name).toBe("Outro Nome");
});

it("refuses a file that is not a whole copy and keeps what is stored", () => {
  applyEdit(() => upsertClub(renamed));
  const refused = {
    "not json": "unreadable",
    '{"name":"package"}': "notEditor",
    '{"clubs":[]}': "notEditor",
    '{"players":[{"id":"a"}]}': "incomplete",
    '{"players":[{"id":"a","clubId":"fla","name":"Sem Nível","pos":"FW","age":20}]}': "incomplete",
    '{"players":[{"id":"a","clubId":"fla","name":"Sem Idade","pos":"FW","ovr":70}]}': "incomplete",
    '{"players":[{"id":"a","clubId":"fla","name":"X","pos":"ZZ","age":20,"ovr":70}]}': "incomplete",
    '{"players":[{"id":"a","clubId":"fla","name":"X","pos":"FW","age":20,"ovr":70,"pace":"10"}]}':
      "incomplete",
    '{"competitions":[{"id":"a","name":"b"}]}': "incomplete",
    '{"clubs":{"fla":{"id":"fla"}}}': "incomplete",
  };
  for (const [file, error] of Object.entries(refused))
    expect(importCustomJson(file), file).toEqual({ ok: false, error });
  expect(readCustom().clubs["fla"]?.name).toBe("Meu Time");
  expect(importCustomJson('{"clubs":{},"players":[],"competitions":[]}')).toEqual({ ok: true });
});

it("opens a copy whose player has only what the game cannot work out", () => {
  const player = { id: "a", clubId: "fla", name: "Zé", pos: "FW", age: 20, ovr: 70 };
  expect(importCustomJson(JSON.stringify({ players: [player] }))).toEqual({ ok: true });
  expect(readCustom().players).toEqual([player]);
});

it("keeps typed numbers inside their limits", () => {
  const age = { min: 15, max: 44, step: 1 };
  expect(["", "x", "3", "20.6", "90"].map((typed) => clampNumber(typed, age, 24))).toEqual([
    24, 24, 15, 21, 44,
  ]);
  expect(clampNumber("0.35", { min: 0, max: 1000, step: 0.05 }, 1)).toBe(0.35);
});

it("opens the club list on the league of the club", () => {
  expect(pickFor("fla")).toEqual({ leagueId: CLUBS["fla"]!.league, clubId: "fla" });
  // A club that is not loaded keeps its id, so saving does not move the player.
  expect(pickFor("nobody")).toEqual({ leagueId: LEAGUES[0]!.id, clubId: "nobody" });
  expect(CLUBS[pickFor().clubId]).toBeDefined();
});
