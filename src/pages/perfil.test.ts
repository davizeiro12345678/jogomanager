import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const state = vi.hoisted(() => ({
  career: null as unknown,
  isLoading: false,
  signedIn: false as boolean | null,
  status: "empty",
}));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ ...state, update: () => true }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
// Neighbours with their own data and owners; this test is about the profile itself.
vi.mock("@/components/game/ClubHeritagePanel", () => ({ ClubHonoursPanel: () => null }));
vi.mock("@/components/GuestCloudPrompt", () => ({ GuestCloudPrompt: () => null }));
vi.mock("@/components/PasskeySettings", () => ({ PasskeySettings: () => "CHAVE" }));
vi.mock("@/components/game/BringGuestCareer", () => ({ BringGuestCareer: () => "OFERTA" }));
vi.mock("@/features/activity/ActivityRanking", () => ({ ActivityRanking: () => null }));
vi.mock("@/features/ads/AdMetricsPanel", () => ({ AdMetricsPanel: () => null }));
vi.mock("@/features/ads/AdZones", () => ({ SidebarAd: () => null }));

import { Perfil } from "./perfil";

const render = (lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(Perfil),
    ),
  );

const match = (gf: number, ga: number, season = 1) => ({
  season,
  round: 1,
  comp: "Liga",
  opponentId: "x",
  home: true,
  gf,
  ga,
  players: [],
});

beforeEach(() => {
  state.career = null;
  state.isLoading = false;
  state.signedIn = false;
  state.status = "empty";
});

describe("manager profile", () => {
  it("waits for the saved career before saying there is none", () => {
    state.isLoading = true;
    expect(render()).toContain('aria-busy="true"');
    expect(render()).not.toContain('href="/new"');
    state.isLoading = false;
    expect(render()).toContain("Você ainda não tem um treinador");
    expect(render()).toContain('href="/new"');
  });

  it("keeps the account's own settings within reach without a career", () => {
    expect(render()).not.toContain("CHAVE");
    state.signedIn = true;
    expect(render()).toContain("CHAVE");
    state.status = "error";
    expect(render()).toContain("CHAVE");
    // The first reading; perfil-settings.test.ts follows the later ones.
    state.isLoading = true;
    expect(render()).not.toContain("CHAVE");
    state.isLoading = false;
    state.career = { ...initCareer("bra", "fla", "Ana"), results: [] };
    expect(render().split("CHAVE")).toHaveLength(2);
  });

  it("offers the guest's career only to an account that is known to have none", async () => {
    state.signedIn = true;
    // The offer is fetched on demand: the first drawing asks for it.
    await vi.waitFor(() => expect(render()).toContain("OFERTA"));
    for (const status of ["tombstoned", "offline", "error"]) {
      state.status = status;
      expect(render()).not.toContain("OFERTA");
    }
    state.status = "empty";
    state.signedIn = false;
    expect(render()).not.toContain("OFERTA");
  });

  it.each([
    ["pt-BR", "Contratado", "Primeira vitória"],
    ["en", "Hired", "First win"],
    ["es", "Contratado", "Primera victoria"],
  ] as const)("counts the whole career, not one season, in %s", (lang, hired, achievement) => {
    const career: CareerState = {
      ...initCareer("bra", "fla", "Ana"),
      results: [],
      achievements: ["primeira-vitoria", "id-que-nao-existe"],
      matchLog: [match(3, 1, 2), match(0, 0), match(1, 2)],
    };
    state.career = career;
    const figures = [
      ...render(lang).matchAll(/class="file-ledger-value"><span[^>]*>([^<]*)<\/span>/g),
    ].map(([, n]) => n);
    expect(figures).toEqual(["3", "1", "1", "1", "33%", "4", "3", "0"]);
    expect(render(lang)).toContain(hired);
    expect(render(lang)).toContain(achievement);
    expect(render(lang)).not.toContain("undefined");
  });
});
