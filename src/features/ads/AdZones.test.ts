import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ lang: "pt-BR", metrics: "[]" }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: state.lang }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));

import { AdMetricsPanel } from "./AdMetricsPanel";
import { NativeSponsoredCard, SidebarAd } from "./AdZones";
import config from "./ads.config.json";

beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => (key.includes("metrics") ? state.metrics : null),
  });
});
afterEach(() => {
  state.lang = "pt-BR";
  state.metrics = "[]";
  vi.unstubAllGlobals();
});

describe("suggestions inside the game", () => {
  it.each([
    ["pt-BR", "Sugestão do jogo", "Abrir treinos"],
    ["en", "Suggested by the game", "Open training"],
    ["es", "Sugerencia del juego", "Abrir entrenamientos"],
  ])("says who suggests and speaks the reader's language (%s)", (lang, label, action) => {
    state.lang = lang;
    const markup = renderToStaticMarkup(
      createElement(NativeSponsoredCard, { context: "news", placement: "feed" }),
    );
    expect(markup).toContain(`aria-label="${label}"`);
    expect(markup).toContain(`${label}</p>`);
    expect(markup).toContain(`<a href="/training">${action}</a>`);
  });

  it("has texts for every campaign and only calls a partner sponsored", () => {
    expect(config.campaigns.every((campaign) => campaign.kind === "own")).toBe(true);
    const markup = renderToStaticMarkup(createElement(SidebarAd, { context: "profile" }));
    expect(markup).toContain("Ajuste a imagem do estádio");
    expect(markup).not.toMatch(/undefined|Patrocinado/);
  });
});

describe("suggestions seen on this device", () => {
  it("shows the title the player saw, never the internal name", () => {
    state.metrics = JSON.stringify([
      { campaignId: "career-training", placement: "feed", type: "impression", at: 1 },
      { campaignId: "career-training", placement: "feed", type: "click", at: 2 },
      { campaignId: "store-coins", placement: "inventory", type: "impression", at: 3 },
      { campaignId: "store-boost", placement: "inventory", type: "impression", at: 4 },
    ]);
    const markup = renderToStaticMarkup(createElement(AdMetricsPanel));
    expect(markup).toContain("Prepare o time antes da próxima rodada");
    expect(markup).toContain("Vistas: 1 · Abertas: 1 · Fechadas: 0");
    expect(markup).toContain("Itens da loja");
    expect(markup).toContain("Vistas: 2 · Abertas: 0 · Fechadas: 0");
    expect(markup).not.toMatch(/career-training|store-/);
  });

  it("explains an empty list", () => {
    expect(renderToStaticMarkup(createElement(AdMetricsPanel))).toContain(
      "Nenhuma sugestão apareceu neste aparelho até agora.",
    );
  });
});
