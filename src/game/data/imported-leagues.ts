import type { Club, League } from "../types";

/** `short` and `secondary` are written only when they differ from the usual ones below. */
type ImportedClub = [
  id: string,
  name: string,
  primary: string,
  strength: number,
  short?: string,
  secondary?: string,
];
export interface ImportedLeague {
  id: string;
  name: string;
  country: string;
  flag: string;
  clubs: ImportedClub[];
}

/** The first three letters or figures of the name. */
export const shortName = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}]/gu, "")
    .slice(0, 3)
    .toUpperCase();

/** What can be worked out does not travel: these lists are in the first download. */
export const importedLeagues = (raw: readonly ImportedLeague[]): League[] =>
  raw.map((league) => ({
    ...league,
    clubs: league.clubs.map(
      ([id, name, primary, strength, short, secondary = "#ffffff"]): Club => ({
        id,
        name,
        short: short || shortName(name),
        league: league.id,
        primary,
        secondary,
        strength,
      }),
    ),
  }));
