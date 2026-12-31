import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { WorkerMatchView } from "@/game/live-match";
import { DEFAULT_QUICK_MATCH_LEAGUE } from "@/game/quick-match-catalog";
import { buildTeamSetup } from "@/game/quickMatch";
import { I18nContext } from "@/i18n/context";
import { translateBootstrap } from "@/i18n/bootstrap-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { MatchReport } from "./MatchReport";

vi.mock("@/components/GuestCloudPrompt", () => ({
  GuestCloudPrompt: () => createElement("aside", { "aria-label": "Salvar carreira na nuvem" }),
}));
vi.mock("@/features/ads/AdZones", () => ({
  NativeSponsoredCard: () => createElement("article", { "aria-label": "Patrocínio no relatório" }),
  CornerAd: () => createElement("aside", { "aria-label": "Anúncio flutuante" }),
}));

function renderReport(options: { mode?: "quick"; advancing?: boolean } = {}, lang: Lang = "pt-BR") {
  const homeId = DEFAULT_QUICK_MATCH_LEAGUE.clubs[0]!.id;
  const awayId = DEFAULT_QUICK_MATCH_LEAGUE.clubs[1]!.id;
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      {
        value: {
          lang,
          t: (key: string) => translateBootstrap(lang, key),
          setLang: vi.fn(),
          dir: "ltr",
        },
      },
      createElement(MatchReport, {
        sim: new WorkerMatchView(buildTeamSetup(homeId), buildTeamSetup(awayId)),
        homeId,
        awayId,
        mySide: "home",
        onFinish: vi.fn(),
        ...options,
      }),
    ),
  );
}

it("labels the quick match return destination and omits cloud career saving", () => {
  const report = renderReport({ mode: "quick" });
  expect(report).toContain("Fim de jogo");
  expect(report).toContain("Voltar à escolha de times");
  expect(report).not.toContain("Salvar carreira na nuvem");
});

it("retains the career destination and cloud saving for career matches", () => {
  const report = renderReport();
  expect(report).toContain("Voltar à central");
  expect(report).toContain("Salvar carreira na nuvem");
});

it("keeps sponsorship inside the report so it cannot cover the match log", () => {
  const report = renderReport();
  expect(report).toContain("Patrocínio no relatório");
  expect(report).not.toContain("Anúncio flutuante");
});

it("suggests nothing of the career after a quick match", () => {
  expect(renderReport({ mode: "quick" })).not.toContain("Patrocínio no relatório");
});

it("renders the English quick report chrome and return action in one language", () => {
  const report = renderReport({ mode: "quick" }, "en");
  for (const label of [
    "Full time",
    "Summary",
    "Ratings",
    "Shots",
    "Match log",
    "Possession",
    "On target",
    "Fouls",
    "No goals scored.",
    "Back to team selection",
  ]) {
    expect(report).toContain(label);
  }
  expect(report).not.toContain("Fim de jogo");
  expect(report).not.toContain("Salvar carreira na nuvem");
});

it("localizes the Spanish career report and its advancing state", () => {
  const report = renderReport({}, "es");
  expect(report).toContain("Final del partido");
  expect(report).toContain("Acta");
  expect(report).toContain("Posesión");
  expect(report).toContain("Volver al centro del club");
  expect(renderReport({ advancing: true }, "es")).toContain("Guardando el resultado…");
});

it("gives all postmatch tabs a labelled list and linked panels", () => {
  const report = renderReport({ mode: "quick" });
  expect(report).toContain('role="tablist"');
  const triggers = [...report.matchAll(/role="tab"[^>]+aria-controls="([^"]+)"/g)];
  expect(triggers).toHaveLength(4);
  for (const [, panelId] of triggers) {
    expect(report).toContain(`id="${panelId}"`);
  }
  expect(report).toContain('role="tabpanel"');
  expect(report).toContain('aria-selected="true"');
});
