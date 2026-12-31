import { fillMessage } from "@/i18n/feature-messages";
import type { LeagueTable } from "@/lib/real-football.functions";

/**
 * Portuguese lives here, apart from the page's catalogue: the route's head uses
 * it for the data search engines read, and it must not bring the page along.
 * The league comes first, without an article: some are "o", others "a".
 */
export const LEAGUE_FAQ = {
  leader: {
    q: "{league} {season}: quem é o líder?",
    a: "{team}. Pontos: {points}. Jogos: {played}.",
  },
  scorer: {
    q: "{league}: quem é o artilheiro?",
    a: "{name} ({team}). Gols: {goals}.",
  },
  assists: {
    q: "{league}: quem tem mais assistências?",
    a: "{name} ({team}). Assistências: {assists}.",
  },
  play: {
    q: "{league}: dá para treinar um clube desta liga no jogo?",
    a: "Sim. Todos os clubes desta liga ({league}) estão no Pro Football Manager 3D, grátis no navegador, com elencos reais.",
  },
};

export function leagueFaq(table: LeagueTable, league: string, words = LEAGUE_FAQ) {
  const leader = table.groups[0]?.[0];
  const [scorer] = table.scorers;
  const [assister] = table.assisters;
  const values = { league, season: table.season };
  const say = (entry: { q: string; a: string }, more: Record<string, string | number> = {}) => ({
    q: fillMessage(entry.q, values),
    a: fillMessage(entry.a, { ...values, ...more }),
  });
  return [
    ...(leader
      ? [
          say(words.leader, {
            team: leader.team.name,
            points: leader.points,
            played: leader.all.played,
          }),
        ]
      : []),
    ...(scorer
      ? [say(words.scorer, { name: scorer.name, team: scorer.team, goals: scorer.goals })]
      : []),
    ...(assister
      ? [
          say(words.assists, {
            name: assister.name,
            team: assister.team,
            assists: assister.assists,
          }),
        ]
      : []),
    say(words.play),
  ];
}
