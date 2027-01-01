import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const state = vi.hoisted(() => ({ settling: null as unknown }));
vi.mock("@/hooks/useCareer", () => ({ useCareer: () => state }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));

import FreePlayBand from "./FreePlayBand";

const render = (lang: Lang) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(FreePlayBand),
    ),
  );
beforeEach(() => void (state.settling = null));

it.each([
  ["pt-BR", "Jogo livre", "Voltar à minha carreira"],
  ["en", "Free play", "Back to my career"],
  ["es", "Juego libre", "Volver a mi carrera"],
] as const)("names the mode in words and shows the way out in %s", (lang, badge, leave) => {
  const band = render(lang);
  expect(band).toContain('role="note"');
  expect(band).toContain(badge);
  expect(band).toContain(leave);
  expect(band).toContain('href="/sandbox"');
});

it("waits for the change being kept before it lets go", () => {
  expect(render("pt-BR")).not.toContain("aria-disabled=");
  state.settling = {};
  expect(render("pt-BR")).toContain('aria-disabled="true"');
});
