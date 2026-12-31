import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { computeTable } from "@/game/season";
import { I18nContext } from "@/i18n/context";
import { squadMessages } from "@/i18n/squad-messages";

const list = vi.hoisted(() => ({
  slots: [] as unknown[],
  slot: 0,
  search: null as null | { onChange: (event: { target: { value: string } }) => void },
}));

// The list's state is kept between drawings, in the order it asks for it.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (first: unknown) => {
    const at = list.slot++;
    if (!(at in list.slots)) list.slots[at] = typeof first === "function" ? first() : first;
    return [list.slots[at], (next: unknown) => (list.slots[at] = next)];
  },
}));
vi.mock("@/components/ui/input", () => ({
  Input: (props: NonNullable<typeof list.search>) => ((list.search = props), null),
}));

import { LeagueStandings } from "./LeagueStandings";
import { PlayerList } from "./squad/PlayerList";

const career = initCareer("bra", "fla", "Ana");
const [named, other] = Object.values(career.players);
const players = [
  { ...named!, name: "Éderson Conceição" },
  { ...other!, name: "Bruno Lima" },
];
const squad = () =>
  createElement(PlayerList, {
    career,
    players,
    update: () => true,
    locked: false,
    onOpen: () => undefined,
    locale: "pt",
    words: squadMessages("pt-BR"),
  });
const standings = () => createElement(LeagueStandings, { career, table: computeTable(career) });

function draw(element: ReturnType<typeof squad | typeof standings>) {
  list.slot = 0;
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      element,
    ),
  );
}
function search(component: typeof squad | typeof standings, typed: string) {
  draw(component());
  list.search!.onChange({ target: { value: typed } });
  return draw(component());
}

beforeEach(() => {
  list.slots = [];
});

describe("a search typed on a phone keyboard, without accents", () => {
  it.each(["ederson", "CONCEICAO", " éderson ", "conceição"])("finds the player by %j", (typed) => {
    const html = search(squad, typed);
    expect(html).toContain("Éderson Conceição");
    expect(html).not.toContain("Bruno Lima");
  });

  it.each(["sao paulo", "São Paulo", "SAO "])("finds the club of the table by %j", (typed) => {
    const html = search(standings, typed);
    expect(html).toContain(CLUBS["sao"]?.name ?? "São Paulo");
    expect(html).not.toContain("Flamengo");
  });

  it("still finds nobody when the name is another one", () => {
    expect(search(squad, "xyz")).not.toContain("Éderson Conceição");
  });
});
