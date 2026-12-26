import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer, resign } from "@/game/career";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const state = vi.hoisted(() => ({
  career: null as unknown,
  settling: null as unknown,
  isLoading: false,
}));

vi.mock("@/hooks/useCareer", () => ({ useCareer: () => ({ ...state, update: () => true }) }));
vi.mock("@/components/game/services/OpponentReportCard", () => ({
  OpponentReportCard: () => null,
}));
vi.mock("@/components/game/RealClubInfo", () => ({ RealClubInfo: () => null }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { PreMatchPage } from "./pre-jogo";

const headings = (lang: Lang = "pt-BR") =>
  [
    ...renderToStaticMarkup(
      createElement(
        I18nContext.Provider,
        { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
        createElement(PreMatchPage),
      ),
    ).matchAll(/<h1[^>]*>(.*?)<\/h1>/g),
  ].map(([, text]) => text);

let career: CareerState;
beforeEach(() => {
  career = initCareer("bra", "fla", "Ana");
  Object.assign(state, { career, settling: null, isLoading: false });
});

describe("the build-up to a match", () => {
  it("is named by the two clubs", () => {
    expect(headings()).toEqual([expect.stringMatching(/^Flamengo contra |contra Flamengo$/)]);
  });

  it("has its heading while the career is being read", () => {
    Object.assign(state, { career: null, isLoading: true });
    expect(headings()).toEqual(["Pré-jogo"]);
    expect(headings("en")).toEqual(["Match build-up"]);
    expect(headings("es")).toEqual(["Previa del partido"]);
  });

  it("has one heading with no career, no club and no match left", () => {
    state.career = null;
    expect(headings()).toHaveLength(1);
    state.career = resign(career);
    expect(headings()).toEqual(["Você está sem clube"]);
    state.career = { ...career, fixtures: [] };
    expect(headings()).toEqual(["Temporada encerrada"]);
  });
});
