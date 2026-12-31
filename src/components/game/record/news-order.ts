/** Which story opens the press room, how the others are grouped, and what each one asks for. */
import type { CareerState, NewsItem, NewsKind } from "@/game/types";
import { stillOpen } from "./open-offers";

export type NewsSubject = "results" | "market" | "absences" | "club";

export const SUBJECT: Record<NewsKind, NewsSubject> = {
  resultado: "results",
  premio: "results",
  mercado: "market",
  lesao: "absences",
  cartao: "absences",
  sistema: "club",
  vestiario: "club",
  coletiva: "club",
};

export interface Story extends NewsItem {
  /** The round the save was in when it came out; `round` is the one it is about. */
  printed: number;
  /** 0 at the present club, 1 at the one before: a new job plays the rounds again. */
  spell: number;
}

/**
 * Each match is written twice: the bare score when it ends, and the reaction of
 * the supporters one round later. The second one says everything, so it goes
 * back to the round of its match and the bare score leaves.
 */
export function pressStories(news: readonly NewsItem[]): Story[] {
  const told = new Set<string>();
  let spell = 0;
  // The newest item comes first, so the signing closes the present club's part.
  const stories = news.map((item) => {
    if (item.id.startsWith("hire-")) spell++;
    const match = /^world-match:.*?:(\d+):(\d+):/.exec(item.id);
    if (match) told.add(`${spell}-${match[1]}-${match[2]}`);
    return { ...item, round: match ? Number(match[2]) : item.round, printed: item.round, spell };
  });
  return stories.filter(
    ({ id, season, round, spell: club }) =>
      !/^res-\d+-\d+/.test(id) || !told.has(`${club}-${season}-${round}`),
  );
}

type Desk = Pick<CareerState, "season" | "round" | "offers" | "jobOffers" | "players">;

const openOffer = (item: NewsItem, career: Desk) =>
  career.offers.some(
    (offer) =>
      item.id === `oi-${offer.id}` &&
      stillOpen(career, offer) &&
      Boolean(career.players[offer.playerId]),
  );

/** Going down is filed as a prize, and nobody celebrates it. */
export const isRelegation = ({ id }: Pick<NewsItem, "id">) => id.startsWith("desceu-");

/** Lower comes first: a title, a dismissal or a new job, a prize, an injury, an open offer, a result. */
function weight(item: NewsItem, career: Desk): number {
  if (/^(?:hire|sack|champion|cup-win)-/.test(item.id) || isRelegation(item)) return 0;
  // Who went up and down in every other division, one item for each.
  if (item.id.startsWith("pyramid-")) return 6;
  if (item.kind === "premio") return 1;
  // "Recuperado" is filed as an injury too, and it is no headline.
  if (item.kind === "lesao" && !item.id.startsWith("heal-")) return 2;
  if (item.kind === "mercado" && openOffer(item, career)) return 3;
  return item.kind === "resultado" ? 4 : 5;
}

/** The most important story of the last round that had any. */
export function leadStory(stories: readonly Story[], career: Desk): Story | undefined {
  const [newest] = [...stories].sort(
    (a, b) => b.season - a.season || a.spell - b.spell || b.printed - a.printed,
  );
  return stories
    .filter(
      (s) =>
        s.season === newest?.season && s.spell === newest.spell && s.printed === newest.printed,
    )
    .map((story) => ({ story, order: weight(story, career) }))
    .sort((a, b) => a.order - b.order)[0]?.story;
}

export interface NewsRound {
  season: number;
  round: number;
  spell: number;
  stories: Story[];
}

export function newsRounds(stories: readonly Story[], career: Desk): NewsRound[] {
  const rounds = new Map<string, NewsRound>();
  for (const story of stories) {
    const { season, round, spell } = story;
    const key = `${spell}-${season}-${round}`;
    const group = rounds.get(key) ?? { season, round, spell, stories: [] };
    group.stories.push(story);
    rounds.set(key, group);
  }
  for (const { stories: list } of rounds.values())
    list.sort((a, b) => weight(a, career) - weight(b, career));
  return [...rounds.values()].sort(
    (a, b) => b.season - a.season || a.spell - b.spell || b.round - a.round,
  );
}

export interface NewsAction {
  to: "/transfers" | "/squad" | "/board" | "/carreira";
  does: "offer" | "squad" | "job" | "press";
}

/** What can still be done about a story. An offer that ran out or a player already back asks for nothing. */
export function newsAction(item: Story, career: Desk): NewsAction | null {
  // A new job starts the rounds again: what happened at the last club is not recent here.
  const fresh = item.spell === 0 && item.season === career.season && item.round >= career.round - 1;
  switch (item.kind) {
    case "mercado":
      return openOffer(item, career) ? { to: "/transfers", does: "offer" } : null;
    case "lesao":
    case "cartao": {
      const who = /^(?:inj|susp|sentoff)-(.+)-\d+$/.exec(item.id)?.[1];
      const player = who ? career.players[who] : undefined;
      return player && (player.injuryWeeks > 0 || player.suspended)
        ? { to: "/squad", does: "squad" }
        : null;
    }
    case "vestiario":
      return fresh ? { to: "/squad", does: "squad" } : null;
    case "coletiva":
      return fresh ? { to: "/carreira", does: "press" } : null;
    default:
      return career.jobOffers.some((job) => item.id === `ji-${job.id}` && stillOpen(career, job))
        ? { to: "/board", does: "job" }
        : null;
  }
}
