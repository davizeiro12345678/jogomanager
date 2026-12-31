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
  saving: false,
}));

vi.mock("@/hooks/useCareer", () => ({ useCareer: () => ({ ...state, update: () => true }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { BoardPage } from "./board";

const render = (lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(BoardPage),
    ),
  );
const buttons = (page: string) => page.match(/<button[^>]*>/g) ?? [];

let career: CareerState;
beforeEach(() => {
  career = initCareer("bra", "fla", "Ana");
  Object.assign(state, { career, settling: null, isLoading: false, saving: false });
});

describe("board room", () => {
  it.each([
    ["pt-BR", "Pedir demissão", "Risco de demissão"],
    ["en", "Resign", "Risk of being sacked"],
    ["es", "Renunciar", "Riesgo de despido"],
  ] as const)("says where the coach stands in %s", (lang, leave, risk) => {
    const page = render(lang);
    expect(page).toContain(leave);
    expect(page).toContain(risk);
    expect(page).not.toMatch(/undefined|\{\w+\}/);
  });

  it("stays on screen, with its buttons locked, while a choice is saved", () => {
    Object.assign(state, { career: null, settling: career });
    const page = render();
    expect(page).toContain("Comissão técnica");
    expect(buttons(page).length).toBeGreaterThan(0);
    expect(buttons(page).every((button) => button.includes("disabled"))).toBe(true);
  });

  it("says how much is missing instead of offering what the club cannot pay", () => {
    state.career = { ...career, finances: { ...career.finances, budget: 1 } };
    const page = render();
    expect(page).toContain("Faltam €1,4M no caixa");
    expect(page).not.toContain("Melhorar por");
  });

  it("shows a coach without a club only the offers", () => {
    state.career = resign(career);
    const page = render();
    expect(page).toContain("Você está sem clube");
    expect(page).toContain("Ver convite");
    expect(page).not.toContain("Pedir demissão");
    expect(page).not.toContain("Comissão técnica");
  });

  it("says what each improvement adds to the bill before it is pressed", () => {
    const page = render();
    expect(page).toMatch(/O próximo soma €\d+k por semana\./);
    // No box inside the box: the lack of offers is one line.
    expect(page).toContain("Nenhum convite no momento.");
    expect(page).not.toContain("content-state");
  });
});
