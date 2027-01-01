import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { CareerState } from "@/game/types";

const KEY = "manager3d.career.slot";
let values: Map<string, string>;
let device: Map<string, string>;
let assign: ReturnType<typeof vi.fn>;
const box = (map: Map<string, string>) => ({
  getItem: (key: string) => map.get(key) ?? null,
  setItem: (key: string, value: string) => void map.set(key, value),
  removeItem: (key: string) => void map.delete(key),
});

beforeEach(() => {
  vi.resetModules();
  values = new Map();
  device = new Map();
  assign = vi.fn();
  vi.stubGlobal("window", {
    sessionStorage: box(values),
    localStorage: box(device),
    location: { assign },
  });
});
afterEach(() => vi.unstubAllGlobals());

const load = () => import("./career-slot");

it("opens the normal career unless this tab asked for free play", async () => {
  expect((await load()).isSandboxSlot()).toBe(false);
  vi.resetModules();
  values.set(KEY, "anything");
  expect((await load()).isSandboxSlot()).toBe(false);
  vi.resetModules();
  values.set(KEY, "sandbox");
  expect((await load()).isSandboxSlot()).toBe(true);
});

it("opens the normal career on the server and where the browser blocks storage", async () => {
  vi.stubGlobal("window", {
    get sessionStorage(): Storage {
      throw new Error("blocked");
    },
    location: { assign },
  });
  const slot = await load();
  expect(slot.isSandboxSlot()).toBe(false);
  expect(() => slot.openSlot("sandbox", "/sandbox")).toThrow();
  expect(assign).not.toHaveBeenCalled();
  vi.stubGlobal("window", undefined);
  vi.resetModules();
  expect((await load()).isSandboxSlot()).toBe(false);
});

it("changes the career only by loading the page again", async () => {
  const slot = await load();
  slot.openSlot("sandbox", "/sandbox");
  expect(assign).toHaveBeenCalledExactlyOnceWith("/sandbox");
  expect(values.get(KEY)).toBe("sandbox");
  slot.openSlot("normal", "/carreiras");
  expect(values.has(KEY)).toBe(false);
});

it("gives each account, and the visitor, a compartment that is nobody's account", async () => {
  const { sandboxOwner, isSandboxOwner } = await load();
  expect(sandboxOwner(null)).toBe("sandbox~guest");
  expect(sandboxOwner("abc")).toBe("sandbox~abc");
  expect([null, undefined, "abc"].map(isSandboxOwner)).toEqual([false, false, false]);
  expect(isSandboxOwner(sandboxOwner("abc"))).toBe(true);
});

it("gives free play its own world, club drafts and guide marks", async () => {
  const club = { id: "my-club" } as never;
  const use = async () => {
    vi.resetModules();
    const [{ activeWorldId, scopedKey, setActiveWorld }, { saveClubDraft, listClubDrafts }] =
      await Promise.all([import("./world-scope"), import("./myClub")]);
    return { activeWorldId, scopedKey, setActiveWorld, saveClubDraft, listClubDrafts };
  };
  const normal = await use();
  expect(normal.scopedKey("edits")).toBe("edits");
  normal.saveClubDraft(club, "one");
  const before = JSON.stringify([...device]);

  values.set(KEY, "sandbox");
  const free = await use();
  // Not the bare key: that is where the oldest normal careers keep their edits.
  expect(free.scopedKey("edits")).toBe("edits::sandbox");
  expect(free.listClubDrafts()).toEqual([]);
  free.setActiveWorld("fla-1");
  free.saveClubDraft(club, "two");
  expect(JSON.stringify([...device].filter(([key]) => !key.endsWith(".sandbox")))).toBe(before);

  values.delete(KEY);
  expect((await use()).activeWorldId()).toBe("default");
});

it("counts nothing of free play as the normal career in the statistics", async () => {
  vi.stubGlobal("localStorage", box(device));
  vi.stubGlobal("sessionStorage", box(values));
  device.set("jm.career-analytics-id", "normal-id");
  values.set(KEY, "sandbox");
  const { careerAnalyticsId, claimCareerReturn } = await import("./career-analytics-id");
  expect(careerAnalyticsId()).not.toBe("normal-id");
  expect(claimCareerReturn("coach", "normal-id")).toBe(false);
  expect([...device]).toEqual([["jm.career-analytics-id", "normal-id"]]);
  expect([...values]).toEqual([[KEY, "sandbox"]]);
});

it("refuses a free-play file in the normal career and opens it in free play", async () => {
  const { initCareer } = await import("@/game/career");
  const career = {
    ...initCareer("bra", "fla", "Ana"),
    sandbox: { v: 1, rival: 6, safe: false },
  } as CareerState;
  const { exportCareerFile, importCareerFile } = await import("@/game/contracts/career-transfer");
  const file = exportCareerFile(career);
  expect(() => importCareerFile(file)).toThrow(/jogo livre/);
  values.set(KEY, "sandbox");
  vi.resetModules();
  const free = await import("@/game/contracts/career-transfer");
  expect(free.importCareerFile(file).sandbox).toEqual({ v: 1, rival: 6, safe: false });
});
