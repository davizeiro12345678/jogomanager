import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState, Player, TransferOffer } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { squadMessages } from "@/i18n/squad-messages";
import { talkMessages } from "@/i18n/talk-messages";

const state = vi.hoisted(() => ({ career: null as unknown }));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({
    career: state.career,
    settling: null,
    saving: false,
    isLoading: false,
    update: () => true,
  }),
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({ data: undefined, isFetching: false, isError: false }),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@/components/game/services/StadiumUpgradePreview", () => ({
  StadiumUpgradePreview: () => null,
}));
vi.mock("@/components/game/services/useCoinService", () => ({
  useCoinService: () => ({ userId: "u", buy: async () => undefined, button: () => ({}) }),
}));

import { TransfersPage } from "@/pages/transfers";
import { SellPanel } from "./market/SellPanel";
import { CareerUpgradesCard } from "./services/CareerUpgradesCard";
import { DressingRoom } from "./squad/DressingRoom";

const draw = (lang: Lang, element: ReactElement) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      element,
    ),
  );
/** The entry of one player: a fold of the market, or a row of a list. */
const entry = (html: string, tag: "details" | "li", name: string) =>
  [...html.matchAll(new RegExp(`<${tag}[ >].*?</${tag}>`, "g"))]
    // The first fold of the market starts inside the fold that holds them all.
    .map(([text]) => text.slice(text.lastIndexOf(`<${tag}`)))
    .find((text) => text.includes(name));

const NOTES = [
  ["pt-BR", "Emprestado pelo Palmeiras até o fim da temporada"],
  ["en", "On loan from Palmeiras until the end of the season"],
  ["es", "Cedido por Palmeiras hasta el final de la temporada"],
] as const;
const BORROWED = "Beto Emprestado";
const OWN = "Caio da Casa";

/** At this level, without the training record that the market would read instead. */
function weak(player: Player): Player {
  const copy = { ...player, ovr: 1, morale: 30, contractYears: 1 };
  delete copy.developmentBase;
  return copy;
}

let career: CareerState;
beforeEach(() => {
  const base = initCareer("bra", "fla", "Ana");
  const [borrowed, own] = base.lineup.map((id) => base.players[id]!);
  // Both open the list, have the shortest contract and complain in the dressing room.
  const offer = (id: string, playerId: string): TransferOffer => ({
    id,
    playerId,
    clubId: "sao",
    amount: 5,
    wage: 100,
    season: base.season,
    round: base.round,
    expiresRound: base.round + 2,
  });
  career = {
    ...base,
    offers: [offer("o-1", borrowed!.id), offer("o-2", own!.id)],
    // The whole squad: nobody leaves a club that is down to sixteen players. The market
    // lists the weakest first, so these two are on its first page.
    players: {
      ...base.players,
      [borrowed!.id]: {
        ...weak(borrowed!),
        name: BORROWED,
        loan: { clubId: "pal", untilSeason: base.season },
      },
      [own!.id]: { ...weak(own!), name: OWN },
    },
  };
  state.career = career;
});

describe.each(NOTES)("a player on loan, in %s", (lang, note) => {
  it("is neither for sale nor for release", () => {
    const html = draw(
      lang,
      createElement(SellPanel, { career, locked: false, update: () => true }),
    );
    expect(entry(html, "details", BORROWED)).toContain(note);
    expect(entry(html, "details", BORROWED)).not.toContain("<button");
    expect(entry(html, "details", OWN)!.match(/<button/g)).toHaveLength(2);
    expect(entry(html, "details", OWN)).not.toContain(note);
  });

  it("can only have an old offer refused", () => {
    const html = draw(lang, createElement(TransfersPage));
    expect(entry(html, "li", BORROWED)).toContain(note);
    expect(entry(html, "li", BORROWED)!.match(/<button/g)).toHaveLength(1);
    expect(entry(html, "li", OWN)!.match(/<button/g)).toHaveLength(2);
  });

  it("has no renewal to buy, and says why", () => {
    const html = draw(lang, createElement(CareerUpgradesCard, { career, paid: {} as never }));
    const contracts = html.slice(html.lastIndexOf("<h3"));
    expect(entry(contracts, "li", BORROWED)).toContain(note);
    expect(entry(contracts, "li", BORROWED)).not.toContain("<button");
    expect(entry(contracts, "li", OWN)).toContain("<button");
  });

  it("is not told he may negotiate, and hears the other talks", () => {
    const html = draw(
      lang,
      createElement(DressingRoom, {
        career,
        update: () => true,
        locked: false,
        words: squadMessages(lang),
        expanded: true,
        onExpand: () => undefined,
      }),
    );
    const release = talkMessages(lang).liberar;
    expect(entry(html, "li", BORROWED)).toContain(note);
    expect(entry(html, "li", BORROWED)).not.toContain(release);
    expect(entry(html, "li", BORROWED)!.match(/<button/g)).toHaveLength(3);
    expect(entry(html, "li", OWN)).toContain(release);
  });
});
