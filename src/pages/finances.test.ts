import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { OPERATING_PLAN_PRESETS, projectFinanceHorizon } from "@/game/finance-forecast";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const page = vi.hoisted(() => ({ career: null as unknown, runwayWeeks: 1 as number | null }));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: page.career, settling: null, saving: false, update: () => true }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, className }: { children: ReactNode; to: string; className: string }) =>
    createElement("a", { href: to, className }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@/game/finance-forecast", async (original) => {
  const real = await original<typeof import("@/game/finance-forecast")>();
  return {
    ...real,
    projectWeeklyFinance: (...args: Parameters<typeof real.projectWeeklyFinance>) => ({
      ...real.projectWeeklyFinance(...args),
      runwayWeeks: page.runwayWeeks,
    }),
  };
});

import { FinancesPage } from "./finances";

const started = initCareer("bra", "fla", "Ana");
page.career = started;
const draw = (lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(FinancesPage),
    ),
  );
const intro = (lang: Lang, weeks: number | null) => {
  page.runwayWeeks = weeks;
  const html = draw(lang);
  return /<header.*?<\/header>/.exec(html)![0].replace(/<[^>]*>/g, " ");
};

it.each([
  ["pt-BR", "o caixa dura 1 semana.", "o caixa dura 7 semanas."],
  ["en", "your cash lasts 1 week.", "your cash lasts 7 weeks."],
  ["es", "la caja dura 1 semana.", "la caja dura 7 semanas."],
] as const)("counts one week and many weeks of cash in %s", (lang, one, many) => {
  expect(intro(lang, 1.8)).toContain(one);
  expect(intro(lang, 7.2)).toContain(many);
});

/** The page as text, one line for each piece. */
function read(career: CareerState, lang?: Lang) {
  Object.assign(page, { career, runwayWeeks: 7 });
  return draw(lang);
}
const text = (html: string) => html.replace(/<[^>]*>/g, "\n").replace(/\n+/g, "\n");
const decision = (html: string) => /<section class="file-decision.*?<\/section>/.exec(html)![0];
const withWages = (share: number): CareerState => ({
  ...started,
  players: Object.fromEntries(
    Object.entries(started.players).map(([id, p]) => [id, { ...p, wage: p.wage * share }]),
  ),
});

describe("the decision", () => {
  it("names the cause and its size, and leads to the wages, when money is short", () => {
    const top = decision(read(started));
    expect(text(top)).toMatch(/Faltam €[\d,]+(M|k) por semana para empatar/);
    expect(text(top)).toMatch(/Maior gasto: salários, com €[\d,]+M por semana, \d+% do que sai\./);
    expect(text(top)).toMatch(/ela teria de cair \d+%\./);
    expect(top).toMatch(/<a href="\/transfers"[^>]*>Reduzir a folha<\/a>/);
  });

  it("has nothing to press when the books balance", () => {
    const html = read(withWages(0.05));
    expect(text(decision(html))).toContain("As contas fecham");
    expect(decision(html)).not.toMatch(/<a |<button/);
    // Every other button on the page is a quiet one.
    expect(html).not.toMatch(/<button[^>]*bg-primary/);
  });
});

describe("the cash of the next rounds", () => {
  it("shows each round of the forecast with its figure", () => {
    const html = read(started);
    const list = /<ol class="cash-ahead">.*?<\/ol>/.exec(html)![0];
    const { weeks } = projectFinanceHorizon(started, 8);
    const rows = list.match(/<li.*?<\/li>/g)!;
    expect(rows).toHaveLength(8);
    rows.forEach((row, i) => {
      const { round, homeGame, closingCash } = weeks[i]!;
      expect(text(row)).toContain(`Rodada ${round}\n${homeGame ? "Em casa" : "Fora"}`);
      const figure = Math.abs(closingCash).toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
      expect(row).toContain(`€${figure}M`);
    });
  });

  it("marks the round where it ends, once", () => {
    const poor = { ...started, finances: { ...started.finances, budget: 12 } };
    const html = read(poor);
    const ends = projectFinanceHorizon(poor, 8).weeks.find((week) => week.closingCash < 0)!.round;
    expect(html.match(/O caixa acaba aqui/g)).toHaveLength(1);
    expect(text(html)).toContain(`o caixa acaba na rodada ${ends}.`);
  });

  it("says a club in debt owes money, never that its cash will run out", () => {
    const owing = { ...started, finances: { ...started.finances, budget: -50.1 } };
    for (const [lang, red, ends] of [
      ["pt-BR", "O caixa já está negativo: -€50,1M.", /caixa acaba|ele acaba|caixa dura/],
      ["en", "Your cash is already below zero: -€50.1M.", /runs out|cash lasts/],
      ["es", "La caja ya está en negativo: -€50,1M.", /se acaba|caja dura/],
    ] as const) {
      const words = text(read(owing, lang));
      expect(words.split(red)).toHaveLength(3);
      expect(words).not.toMatch(ends);
    }
    // The bars grow with the debt instead of staying empty.
    expect(read(owing)).toMatch(/--share:1(?!\d)/);
  });

  it("speaks of one round, never of 1 rounds, before the last match of the season", () => {
    const last = Math.max(...started.fixtures.map((fixture) => fixture.round));
    const season = { ...started, round: last };
    for (const [lang, wrong] of [
      ["pt-BR", /1 rodadas/],
      ["en", /1 rounds/],
      ["es", /1 jornadas/],
    ] as const) {
      const words = text(read({ ...season, ...withWages(0.05), round: last }, lang));
      expect(words).not.toMatch(wrong);
      expect(text(read(season, lang))).not.toMatch(wrong);
    }
    expect(text(read(season))).toContain("Depois da próxima rodada: ");
  });

  it("stops with the season", () => {
    const last = Math.max(...started.fixtures.map((fixture) => fixture.round));
    const html = read({ ...started, round: last - 1 });
    expect(html).toContain("Caixa nas próximas 2 rodadas");
    expect(html.match(/<li data-out|<li><span>Rodada/g)).toHaveLength(2);
    expect(read({ ...started, round: last + 1 })).not.toContain("cash-ahead");
  });
});

describe("the levers", () => {
  it("write what each plan is worth a week", () => {
    const page = text(read(started));
    expect(page).toContain("É o plano de hoje.");
    expect(page.match(/[+-]€\d+k por semana com jogo em casa\./g)!.length).toBeGreaterThanOrEqual(
      OPERATING_PLAN_PRESETS.length - 1,
    );
  });

  it("list the flows from the largest to the smallest", () => {
    const bills = /Sai <.*?<\/ul>/.exec(read(started))![0];
    const shares = [...bills.matchAll(/money-share">(\d+)%/g)].map((match) => Number(match[1]));
    expect(shares.length).toBeGreaterThan(3);
    expect(shares).toEqual([...shares].sort((a, b) => b - a));
  });

  it.each(["pt-BR", "en", "es"] as const)("leave no gap in the words in %s", (lang) => {
    expect(text(read(started, lang))).not.toMatch(/undefined|NaN|\{\w+\}/);
  });
});
