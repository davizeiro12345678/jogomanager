import { afterEach, expect, it, vi } from "vitest";

const idb = vi.hoisted(() => ({ entries: new Map<string, unknown>(), broken: false }));
vi.mock("idb-keyval", () => ({
  clear: async () => {
    if (idb.broken) throw new Error("blocked");
    idb.entries.clear();
  },
}));

import { clearLocalData, deleteDeviceData, exportLocalData } from "./local-data-controls";
afterEach(() => vi.unstubAllGlobals());
function storage() {
  const entries = new Map([
    ["pfm-save", '{"season":2026}'],
    ["pfm-theme", "dark"],
    ["sb-project-auth-token", "private-session"],
  ]);
  vi.stubGlobal("window", {
    localStorage: {
      get length() {
        return entries.size;
      },
      key(index: number) {
        return [...entries.keys()][index] ?? null;
      },
      getItem(key: string) {
        return entries.get(key) ?? null;
      },
      removeItem(key: string) {
        entries.delete(key);
      },
    },
  });
  return entries;
}
it("exports game data without exposing Supabase session tokens", () => {
  storage();
  expect(exportLocalData()).toEqual({ "pfm-save": { season: 2026 }, "pfm-theme": "dark" });
});
it("clears a stable snapshot of game keys while preserving the signed-in session", () => {
  const entries = storage();
  clearLocalData();
  expect([...entries]).toEqual([["sb-project-auth-token", "private-session"]]);
});

it("deletes the career itself, which lives outside the browser's text storage", async () => {
  const entries = storage();
  idb.entries.set("career.v2.guest.career", { season: 4 });
  idb.entries.set("career.v2.guest.snapshots", [{ season: 3 }]);
  expect(await deleteDeviceData()).toBe(true);
  expect(idb.entries.size).toBe(0);
  expect([...entries.keys()]).toEqual(["sb-project-auth-token"]);
});

it("does not say that everything is gone when the career could not be deleted", async () => {
  storage();
  idb.broken = true;
  expect(await deleteDeviceData()).toBe(false);
  idb.broken = false;
});
