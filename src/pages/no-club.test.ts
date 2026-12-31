import { createElement, type ComponentType, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer, resign } from "@/game/career";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const state = vi.hoisted(() => ({
  career: null as unknown,
  settling: null as unknown,
  isLoading: false,
  saving: false,
  status: "ready",
  sync: "local",
}));

vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useCareer: () => ({ ...state, update: () => true }),
}));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => null }));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: () => ({ data: undefined, isLoading: false, isPending: false }),
  useQueryClient: () => ({ invalidateQueries: async () => undefined }),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { AssistentePage } from "./assistente";
import { ClubHub } from "./club";
import { PressPage } from "./coletiva";
import { Dashboard } from "./dashboard";
import { FinancesPage } from "./finances";
import { MatchPage } from "./match";
import { PreMatchPage } from "./pre-jogo";
import { ScoutingPage } from "./scouting";
import { SquadPage } from "./squad";
import { TacticsPage } from "./tactics";
import { AutoSeasonPage } from "./temporada-automatica";
import { TrainingPage } from "./training";
import { TransfersPage } from "./transfers";

const draw = (page: ComponentType, lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(page),
    ),
  );

const WORDS = [
  ["pt-BR", "Você está sem clube", "Ver convites"],
  ["en", "You have no club", "See offers"],
  ["es", "Estás sin club", "Ver ofertas"],
] as const;

beforeEach(() => {
  const career = resign(initCareer("bra", "fla", "Ana"));
  Object.assign(state, { career, settling: null, isLoading: false, saving: false });
});

describe("a coach without a club", () => {
  it.each([
    ["dashboard", Dashboard],
    ["build-up", PreMatchPage],
    ["automatic season", AutoSeasonPage],
    ["training", TrainingPage],
    ["match", MatchPage],
    // Nothing done here would follow him to the next club.
    ["club", ClubHub],
    ["squad", SquadPage],
    ["tactics", TacticsPage],
    ["market", TransfersPage],
    ["scouting", ScoutingPage],
    ["finances", FinancesPage],
    ["press", PressPage],
    ["assistant", AssistentePage],
  ] as const)("is sent to the offers by the %s, never to a match", async (_name, page) => {
    // Some of these screens come in their own download.
    draw(page);
    await vi.dynamicImportSettled();
    for (const [lang, title, offers] of WORDS) {
      const html = draw(page, lang);
      expect(html).toContain(title);
      expect(html).toMatch(new RegExp(`href="/board"[^>]*>${offers}`));
      expect(html).toContain("<h1");
      expect(html).not.toMatch(/href="\/(match|pre-jogo)"|<button/);
    }
  });

  it("keeps the same screens for a coach who has one", () => {
    state.career = initCareer("bra", "fla", "Ana");
    expect(draw(Dashboard)).toContain('href="/pre-jogo"');
    expect(draw(PreMatchPage)).toContain('href="/match"');
    expect(draw(AutoSeasonPage)).toMatch(/<button/);
    expect(draw(TrainingPage)).toMatch(/<button/);
  });
});
