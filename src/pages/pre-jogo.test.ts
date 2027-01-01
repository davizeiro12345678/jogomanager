import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { advanceRound, initCareer, resign } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { leagueClubIds } from "@/game/league-clubs";
import { nextFixture } from "@/game/season";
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

const draw = (lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(PreMatchPage),
    ),
  );
const headings = (lang: Lang = "pt-BR") =>
  [...draw(lang).matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map(([, text]) => text);

let career: CareerState;
beforeEach(() => {
  career = initCareer("bra", "fla", "Ana");
  Object.assign(state, { career, settling: null, isLoading: false });
});

describe("the build-up to a match", () => {
  it("is named by the two clubs", () => {
    expect(headings()).toEqual([
      expect.stringMatching(/^(?:Flamengo contra .+|.+ contra Flamengo)$/),
    ]);
  });

  it("names the knock-out of Série D and where the rival finished in his own group", () => {
    career = initCareer("y5079k", leagueClubIds(career, "y5079k")[0]!, "Ana");
    while (!nextFixture(career)?.stage) {
      const home = nextFixture(career)!.home === career.clubId;
      const score = home ? { hg: 3, ag: 0 } : { hg: 0, ag: 3 };
      career = advanceRound({ ...career, pressure: 0 }, score, [], "Liga", 0);
    }
    state.career = career;
    const shown = draw();
    expect(shown).toContain("Brasileirão Série D · Fase de 64 clubes · Jogo de ida");
    expect(shown).not.toContain("Rodada 11");
    expect(shown).toContain("torcedor! Fase de 64 clubes · Jogo de ida. De um lado");
    for (const [lang, round] of [
      ["en", "Round 11"],
      ["es", "Jornada 11"],
    ] as const)
      expect(draw(lang)).not.toContain(round);
    expect(shown).toMatch(/[1-4]º no grupo/);
    expect(shown).not.toContain("Sem jogos");
    expect(draw("en")).toContain("Group place: ");
    expect(draw("es")).toContain("Partido de ida");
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

describe("a round without a match", () => {
  it("is a rest, not the end of the season, and leads on", () => {
    const mine = (f: CareerState["fixtures"][number]) => f.home === "fla" || f.away === "fla";
    state.career = {
      ...career,
      fixtures: career.fixtures.filter((f) => !(f.round === career.round && mine(f))),
    };
    expect(headings()).toEqual(["Folga na rodada 1"]);
    expect(headings("en")).toEqual(["No match in round 1"]);
    expect(draw()).toContain('href="/temporada-automatica"');
    expect(draw()).not.toContain("encerrada");
  });
});

describe("the form of both clubs", () => {
  it("comes from the league, so the rival has his too", () => {
    expect(draw().match(/Sem jogos/g)).toHaveLength(2);
    const rivalOf = (round: number) => {
      const f = career.fixtures.find(
        (one) => one.round === round && (one.home === "fla" || one.away === "fla"),
      )!;
      return f.home === "fla" ? f.away : f.home;
    };
    state.career = {
      ...career,
      round: 4,
      fixtures: career.fixtures.map((f) =>
        f.round < 4 ? { ...f, homeGoals: 1, awayGoals: 1 } : f,
      ),
    };
    const html = draw();
    expect(html).not.toContain("Sem jogos");
    expect(html).toContain(`Últimos jogos de ${CLUBS[rivalOf(4)]!.name}`);
  });
});
