import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { draftCustom, readCustom } from "./custom-data-storage";
import { readMyClub as readStoredClub } from "./my-club-storage";
import { readMyClub } from "./myClub";
import { officialLookEnabled, setOfficialLook } from "./officialAssets";

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => void values.set(key, value),
  removeItem: (key: string) => void values.delete(key),
};
const stored = (suffix: string) =>
  [...values].find(([key]) => key.startsWith("manager3d.") && key.endsWith(suffix))?.[1];

describe("data stored on the device is checked before use", () => {
  beforeEach(() => {
    values.clear();
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("window", { localStorage: storage });
  });
  afterEach(() => vi.unstubAllGlobals());

  const save = (key: string, value: unknown) => {
    values.set(key, JSON.stringify(value));
  };

  it("drops only the bad editor records and keeps the original text", () => {
    const raw = {
      clubs: { fla: { id: "fla" }, pal: { id: "pal", name: "P", short: "PAL" } },
      players: {},
      competitions: [null, { id: "c", clubIds: ["pal"] }, { id: "d" }],
    };
    save("manager3d.custom.v1", raw);
    const data = readCustom();
    expect(Object.keys(data.clubs)).toEqual(["pal"]);
    expect(data.players).toEqual([]);
    expect(data.competitions.map((c) => c.id)).toEqual(["c"]);
    expect(draftCustom().players).toEqual([]);
    expect(stored("custom.damaged.v1")).toBe(JSON.stringify(raw));
  });

  it("sets nothing aside for data that is whole", () => {
    save("manager3d.custom.v1", { players: [{ id: "p", name: "N" }] });
    expect(readCustom().players).toHaveLength(1);
    expect(stored("custom.damaged.v1")).toBeUndefined();
  });

  it("treats a created club without identity as none, and keeps it", () => {
    save("manager3d.myclub.v1", {});
    expect(readStoredClub()).toBeNull();
    expect(readMyClub()).toBeNull();
    expect(stored("myclub.v1.damaged")).toBe("{}");
  });

  it("fills the missing parts of a created club", () => {
    save("manager3d.myclub.v1", { id: "my-x", name: "X" });
    expect(readStoredClub()).toMatchObject({
      id: "my-x",
      crest: {},
      kit: {},
      stadium: {},
      fans: {},
    });
    expect(readMyClub()).toMatchObject({ id: "my-x", crest: { shape: "shield" } });
  });

  it("keeps the official look readable when the browser blocks storage", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get: blocked });
    expect(officialLookEnabled()).toBe(true);
    expect(() => setOfficialLook(false)).not.toThrow();
  });
});
