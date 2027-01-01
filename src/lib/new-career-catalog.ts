import { LEAGUES, officialClubs } from "@/game/data/leagues";
import { isRetiredLeague } from "@/game/data/retired-leagues";
import type { Club, League } from "@/game/types";
import { readMyClub } from "./my-club-storage";

/**
 * The leagues as a new career will find them. It starts in an empty world, so
 * the open career's own club, edits and competitions must not be offered: they
 * are gone by the time the career is created.
 */
export function newCareerLeagues(): League[] {
  const mine = readMyClub();
  const official = (club: Club): Club => {
    const before = officialClubs.get(club.id);
    return before ? { ...club, ...before } : club;
  };
  return LEAGUES.filter(
    (league) => !league.id.startsWith("custom-") && !isRetiredLeague(league.id),
  ).map((league) => {
    const clubs = league.clubs.flatMap((club) =>
      club.id !== mine?.id ? official(club) : mine.replaced ? official(mine.replaced) : [],
    );
    const untouched =
      clubs.length === league.clubs.length && clubs.every((club, i) => club === league.clubs[i]);
    return untouched ? league : { ...league, clubs };
  });
}
