import { describe, expect, it } from "vitest";

import type { NewsItem } from "@/game/types";
import { leadStory, newsAction, newsRounds, pressStories } from "./news-order";

const item = (id: string, round: number, kind: NewsItem["kind"] = "sistema"): NewsItem => ({
  id,
  season: 1,
  round,
  kind,
  title: id,
  body: "",
});
const desk = { season: 1, round: 4, offers: [], jobOffers: [], players: {} };
/** Newest first, as the career keeps them. */
const news = [
  item("res-3-1", 3, "resultado"),
  item("res-2-1", 2, "resultado"),
  item("res-1-1-gre", 1, "resultado"),
  item("hire-x", 20),
  item("sack-1-20", 20),
  item("res-20-1", 20, "resultado"),
  item("res-1-1", 1, "resultado"),
];

describe("the news after a new job in the same season", () => {
  it("opens with the present club, not with the dismissal", () => {
    expect(leadStory(pressStories(news), desk)?.id).toBe("res-3-1");
    expect(leadStory(pressStories(news.slice(3)), desk)?.id).toBe("hire-x");
  });

  it("puts the rounds of the present club first and apart from the old ones", () => {
    const groups = newsRounds(pressStories(news), desk);
    expect(groups.map(({ spell, round }) => `${spell}-${round}`)).toEqual([
      "0-3",
      "0-2",
      "0-1",
      "1-20",
      "1-1",
    ]);
  });
});

it("offers nothing about the players of the last club", () => {
  const talk = item("talk-1", 9, "vestiario");
  const [here] = pressStories([{ ...talk, round: 3 }]);
  const [, , before] = pressStories([item("res-3-1", 3), item("hire-x", 20), talk]);
  expect(newsAction(here!, desk)).toEqual({ to: "/squad", does: "squad" });
  expect(newsAction(before!, desk)).toBeNull();
});
