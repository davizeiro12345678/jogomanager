// Reading a campaign's overrides does not need the football catalogue or renderer.
import { scopedKey } from "./world-scope";
import type { CustomData } from "./customData";
// One shared answer for "nothing edited": a match asks this for every team it
// sets up. It is frozen, and whoever edits starts from `draftCustom`, a copy.
const EMPTY: CustomData = Object.freeze({
  clubs: Object.freeze({}),
  players: Object.freeze([]) as unknown as CustomData["players"],
  competitions: Object.freeze([]) as unknown as CustomData["competitions"],
});
export function readCustom(): CustomData {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = window.localStorage.getItem(scopedKey("manager3d.custom.v1"));
    if (!raw) return EMPTY;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      keepDamaged(raw);
      return EMPTY;
    }
    // Stored data is untrusted: one bad record must not take the screen down.
    let lost = !isRecord(parsed);
    const source: Partial<Record<keyof CustomData, unknown>> = isRecord(parsed) ? parsed : {};
    const keep = <T>(value: unknown, valid: (item: Record<string, unknown>) => boolean): T[] => {
      if (value === undefined || value === null) return [];
      const list = Array.isArray(value) ? value : [];
      const good = list.filter((item) => isRecord(item) && valid(item));
      if (!Array.isArray(value) || good.length !== list.length) lost = true;
      return good as T[];
    };
    const stored = source.clubs ?? {};
    const entries = isRecord(stored) ? Object.entries(stored) : [];
    const good = entries.filter(
      ([, club]) => isRecord(club) && hasText(club, "id", "name", "short"),
    );
    if (!isRecord(stored) || good.length !== entries.length) lost = true;
    const data = {
      clubs: Object.fromEntries(good) as CustomData["clubs"],
      players: keep<CustomData["players"][number]>(source.players, (p) => hasText(p, "id", "name")),
      competitions: keep<CustomData["competitions"][number]>(source.competitions, (c) =>
        Array.isArray(c["clubIds"]),
      ),
    };
    // The next edit writes only what was kept, so the original is set aside first.
    if (lost) keepDamaged(raw);
    return data;
  } catch {
    return EMPTY;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

const hasText = (value: Record<string, unknown>, ...keys: string[]) =>
  keys.every((key) => typeof value[key] === "string");

/** Keeps the first untouched copy of data that could not be read whole. */
function keepDamaged(raw: string) {
  try {
    const key = scopedKey("manager3d.custom.damaged.v1");
    if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, raw);
  } catch {
    /* No room for a copy: the original stays where it is until the next edit. */
  }
}

/** The same data, free to be changed before it is written back. */
export function draftCustom(): CustomData {
  const { clubs, players, competitions } = readCustom();
  return { clubs: { ...clubs }, players: [...players], competitions: [...competitions] };
}
