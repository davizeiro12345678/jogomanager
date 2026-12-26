import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

type Press = {
  children: ReactNode;
  onClick?: () => void;
  variant?: string;
  disabled?: boolean;
};
const page = vi.hoisted(() => ({
  slots: [] as unknown[],
  slot: 0,
  buttons: [] as { text: string; press: () => void; variant: string; disabled: boolean }[],
  career: null as unknown,
  search: {} as Record<string, unknown>,
  asked: [] as unknown[],
  update: null as unknown,
}));

// There is no browser here: the state is kept between drawings, in the order it is asked for.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = (first: () => unknown) => {
    const at = page.slot++;
    if (!(at in page.slots)) page.slots[at] = first();
    return at;
  };
  return {
    ...react,
    useRef: (first: unknown) => page.slots[slot(() => ({ current: first }))],
    useState: (first: unknown) => {
      const at = slot(() => (typeof first === "function" ? first() : first));
      return [page.slots[at], (next: unknown) => void (page.slots[at] = next)];
    },
  };
});
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    page.asked = queryKey;
    return { isFetching: false, isError: false, refetch: () => undefined, ...page.search };
  },
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => () => undefined }));
vi.mock("@/lib/football.functions", () => ({ searchRealPlayers: () => undefined }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({
    career: page.career,
    settling: null,
    saving: false,
    isLoading: false,
    update: page.update,
  }),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({ children, onClick, variant = "default", disabled = false }: Press) => {
    const text = [children].flat(9).find((child) => typeof child === "string") as string;
    page.buttons.push({ text, press: onClick!, variant, disabled });
    return createElement("button", null, children);
  },
}));

import { askMarket, forgetWish } from "@/components/game/market/market-filters";
import { TransfersPage } from "./transfers";

let clock = 1000;
let career: CareerState;
const update = vi.fn((_next: CareerState) => true);

function draw(lang: Lang = "pt-BR") {
  Object.assign(page, { slot: 0, buttons: [], career, update });
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(TransfersPage),
    ),
  );
  return html.replace(/<[^>]*>/g, "\n").replace(/\n+/g, "\n");
}
function open(lang?: Lang) {
  page.slots = [];
  return draw(lang);
}
const pressed = (text: string) => page.buttons.filter((button) => button.text === text);

const row = (name: string, position: string, overall: number, club_id = "pal") => ({
  id: `x-${name}`,
  name,
  position,
  age: 24,
  overall,
  shirt_number: 8,
  nationality: null,
  photo_url: null,
  club_id,
});
const found = (...rows: ReturnType<typeof row>[]) => ({ data: { rows, hasMore: false } });

beforeEach(() => {
  career = initCareer("bra", "fla", "Ana");
  page.search = found();
  update.mockClear();
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("document", { activeElement: null, getElementById: () => null });
});
afterEach(() => {
  forgetWish();
  vi.unstubAllGlobals();
});

function offerFor(share: number, index = 6) {
  const player = career.players[career.lineup[index]!]!;
  const amount = playerForDisplay(player, career).value * share;
  career = {
    ...career,
    offers: [
      ...career.offers,
      {
        id: `offer-${index}`,
        playerId: player.id,
        clubId: "mci",
        amount,
        wage: player.wage,
        season: career.season,
        round: career.round,
        expiresRound: career.round + 1,
      },
    ],
  };
  return player;
}

describe("the offers", () => {
  it("say how far below the value they are, the role and who comes in", () => {
    const player = offerFor(0.78);
    const text = open();
    expect(text).toContain("1 oferta espera a sua resposta.");
    expect(text).toMatch(/22% abaixo do valor dele, €[\d,]+M/);
    expect(text).toContain("titular");
    expect(text).toMatch(/No lugar entra .+/);
    expect(text).toContain(player.name);
    expect(text).toContain(`Responda até a rodada ${career.round + 1}.`);
  });

  it("have one full button, whatever their number", () => {
    offerFor(0.9);
    offerFor(1.2, 8);
    open();
    // The first two are the offers; the others wait inside the closed list of the squad.
    const looks = pressed("Vender").map(({ variant }) => variant);
    expect(looks.slice(0, 2)).toEqual(["default", "outline"]);
    expect(page.buttons.filter(({ variant }) => variant === "default")).toHaveLength(1);
  });

  it("are not accepted by a double tap", () => {
    const player = offerFor(1);
    open();
    pressed("Vender")[0]!.press();
    const asking = draw();
    expect(asking).toContain(`Vender ${player.name}?`);
    expect(asking).toMatch(/Entram €[\d,]+M e o caixa vai a €[\d,]+M\./);
    expect(asking).toContain("A venda não tem volta.");
    clock += 200;
    pressed("Vender")[0]!.press();
    expect(update).not.toHaveBeenCalled();

    clock += 600;
    pressed("Vender")[0]!.press();
    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0]![0].players[player.id]).toBeUndefined();
  });

  it("leave no empty card when there are none", () => {
    const text = open();
    expect(text).toContain("Nenhum clube fez oferta pelos seus jogadores.");
    expect(text).not.toContain("Ofertas pelos");
    expect(page.buttons.every(({ variant }) => variant !== "default")).toBe(true);
  });
});

describe("the search", () => {
  it("compares each name with the squad and the cash", () => {
    const weakest = career.lineup
      .map((id) => playerForDisplay(career.players[id]!, career))
      .filter((player) => player.pos === "MF")
      .reduce((a, b) => (b.ovr < a.ovr ? b : a));
    page.search = found(row("Rui", "MF", weakest.ovr + 4), row("Leo", "MF", 50));
    career = { ...career, finances: { ...career.finances, budget: 45 } };
    const text = open();
    expect(text).toContain(`+4 sobre ${weakest.name}`);
    expect(text).toContain(`${weakest.ovr - 50} a menos que ${weakest.name}`);
    expect(text).toMatch(/Faltam €[\d,]+(M|k)/);
    expect(text).toContain("Cabe no caixa");
    expect(text).toMatch(/€[\d,]+M ao clube e €\d+k\/sem de salário/);
    expect(pressed("Negociar")).toHaveLength(2);
    expect(text).not.toMatch(/undefined|NaN|\{\w+\}/);
  });

  it("says once when talks open, instead of a dead button in each row", () => {
    page.search = found(row("Rui", "MF", 78), row("Leo", "DF", 74));
    career = { ...career, round: 9 };
    const text = open();
    expect(text.match(/A negociação abre na rodada 19\./g)).toHaveLength(1);
    expect(pressed("Negociar")).toHaveLength(0);
    expect(text).toContain("Fechada");
  });

  it("keeps the filters and offers another try when it fails", () => {
    page.search = { isError: true };
    const text = open();
    expect(text).toContain("Seus filtros continuam aqui");
    expect(pressed("Tentar novamente")[0]).toMatchObject({ variant: "outline" });
  });

  it("opens with what the scouts asked for, once", () => {
    askMarket({ kind: "search", pos: "DF", minOvr: 71 });
    open();
    expect(page.asked[1]).toMatchObject({ pos: "DF", minOvr: 71 });
    forgetWish();
    open();
    expect(page.asked[1]).toMatchObject({ pos: "ALL", minOvr: 60 });
  });
});

it.each([
  ["en", "No club has made an offer", "Weakest sector", "Sell on your own"],
  ["es", "Ningún club ha hecho ofertas", "Línea más débil", "Vender por tu cuenta"],
] as const)("is written in %s", (lang, ...texts) => {
  const text = open(lang);
  for (const expected of texts) expect(text).toContain(expected);
  expect(text).not.toMatch(/undefined|NaN|\{\w+\}/);
});
