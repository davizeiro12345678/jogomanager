import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { createCups } from "@/game/cup";
import type { CupState } from "@/game/types";
import { I18nContext } from "@/i18n/context";

const page = vi.hoisted(() => ({ career: null as unknown }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: page.career, settling: null, isLoading: false }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { CupPage } from "./cup";

const base = initCareer("bra", "fla", "Ana");
const cup = (more: Partial<CupState>): CupState => ({
  id: "national",
  name: "Copa de Teste",
  entered: true,
  out: false,
  winner: null,
  stage: 0,
  ties: [{ round: 0, home: "pal", away: "cor", hg: null, ag: null }],
  everyRounds: 4,
  ...more,
});
const status = (more: Partial<CupState>) => {
  page.career = { ...base, cups: [cup(more)] };
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(CupPage),
    ),
  );
  return /<span class="file-tag[^"]*">([^<]*)<\/span>/.exec(html)![1];
};

it("says when the draw sends the club straight to the next stage", () => {
  expect(status({ automaticEntrants: ["fla"] })).toBe("Entra direto na fase: Quartas de final");
});

it("names the stage the club plays when it has a match in it", () => {
  const ties = [{ round: 0, home: "fla", away: "cor", hg: null, ag: null }];
  expect(status({ ties })).toBe("Próxima fase: Oitavas de final");
});

it("follows the phases of the Copa do Brasil: their real sizes, and where each club comes in", () => {
  const real = createCups(base).find(({ name }) => name === "Copa do Brasil")!;
  expect(real.phases).toHaveLength(9);
  expect(real.ties.some((tie) => [tie.home, tie.away].includes("fla"))).toBe(false);
  // Série A comes in at the fifth, four stages from the opening one.
  expect(status(real)).toBe("Entra direto na fase: Fase de 32 clubes");
  const playing = [{ round: -5, home: "fla", away: "cor", hg: null, ag: null }];
  expect(status({ ...real, automaticEntrants: [], ties: playing })).toBe(
    "Próxima fase: Fase de 28 clubes",
  );
});
