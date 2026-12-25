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
    const parsed = JSON.parse(raw) as Partial<CustomData>;
    return {
      clubs: parsed.clubs ?? {},
      players: parsed.players ?? [],
      competitions: parsed.competitions ?? [],
    };
  } catch {
    return EMPTY;
  }
}

/** The same data, free to be changed before it is written back. */
export function draftCustom(): CustomData {
  const { clubs, players, competitions } = readCustom();
  return { clubs: { ...clubs }, players: [...players], competitions: [...competitions] };
}
