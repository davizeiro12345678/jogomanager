import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const page = vi.hoisted(() => ({ career: null as unknown, runwayWeeks: 1 as number | null }));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: page.career, settling: null, saving: false, update: () => true }),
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

page.career = initCareer("bra", "fla", "Ana");
const intro = (lang: Lang, weeks: number | null) => {
  page.runwayWeeks = weeks;
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(FinancesPage),
    ),
  );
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
