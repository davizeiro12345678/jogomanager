import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { initCareer, runPremiumScouting, runScouting } from "@/game/career";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState } from "@/game/types";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

const page = vi.hoisted(() => ({
  career: null as unknown,
  links: [] as { to: string; onClick?: () => void }[],
}));

vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({
    career: page.career,
    settling: null,
    saving: false,
    status: "ready",
    isLoading: false,
    update: () => true,
  }),
}));
vi.mock("@/hooks/usePaidCareerChanges", () => ({
  usePaidCareerChanges: () => ({ locked: false, charge: vi.fn(), apply: vi.fn() }),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => () => undefined,
}));
vi.mock("@/lib/wallet-items.functions", () => ({ spendScoutReportFn: () => undefined }));
vi.mock("@/components/game/services/DevelopmentServicesCard", () => ({
  DevelopmentServicesCard: () => null,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, onClick }: { children: ReactNode; to: string; onClick?: () => void }) => {
    page.links.push(onClick ? { to, onClick } : { to });
    return createElement("a", { href: to }, children);
  },
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));

import { forgetWish, marketWish } from "@/components/game/market/market-filters";
import { ScoutingPage } from "./scouting";

let career: CareerState;
function draw(state: CareerState, lang: Lang = "pt-BR") {
  Object.assign(page, { career: state, links: [] });
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(ScoutingPage),
    ),
  );
}
const read = (state: CareerState, lang?: Lang) =>
  draw(state, lang)
    .replace(/<[^>]*>/g, "\n")
    .replace(/\n+/g, "\n");

beforeEach(() => void (career = initCareer("bra", "fla", "Ana")));
afterEach(forgetWish);

it("offers the trip once a round", () => {
  const before = read(career);
  expect(before.match(/Enviar olheiros/g)).toHaveLength(1);
  expect(before).toContain("não custam nada");

  const back = runScouting(career);
  const after = read(back);
  expect(after).not.toContain("Enviar olheiros");
  expect(after).toContain("Enviados nesta rodada. Novos nomes na próxima.");

  const next = read({ ...back, round: back.round + 1 });
  expect(next.match(/Enviar olheiros/g)).toHaveLength(1);
  expect(next).toContain("Os nomes de agora dão lugar aos novos.");
});

it("does not take round 1 for round 11", () => {
  const sent = runScouting({ ...career, round: 11 });
  expect(read(sent)).not.toContain("Enviar olheiros");
  expect(read({ ...sent, round: 1 })).toContain("Enviar olheiros");
});

it("still offers it when only the names bought with coins are there", () => {
  const sent = runScouting(career);
  const bought = sent.scoutReports.map((report) => ({ ...report, id: `paid-${report.id}` }));
  const text = read({ ...career, scoutReports: bought });
  expect(text).toContain("Enviar olheiros");
  expect(text).not.toContain("Os nomes de agora dão lugar aos novos.");
});

it("lists the names by potential, each beside the weakest starter", () => {
  const back = runScouting(career);
  const text = read(back);
  const names = [...back.scoutReports]
    .sort((a, b) => b.potential - a.potential || b.ovr - a.ovr)
    .map((report) => text.indexOf(`\n${report.name}\n`));
  expect(names.every((at) => at > 0)).toBe(true);
  expect(names).toEqual([...names].sort((a, b) => a - b));

  const report = back.scoutReports[0]!;
  const rival = career.lineup
    .map((id) => playerForDisplay(career.players[id]!, career))
    .filter((player) => player.pos === report.pos)
    .reduce((a, b) => (b.ovr < a.ovr ? b : a));
  const lead = report.ovr - rival.ovr;
  expect(text).toContain(
    lead === 0
      ? `Mesmo nível de ${rival.name}`
      : `${Math.abs(lead)} a ${lead > 0 ? "mais" : "menos"} que ${rival.name}, seu titular`,
  );
});

it("leads to the market already filtered", () => {
  const back = runScouting(career);
  draw(back);
  const best = [...back.scoutReports].sort(
    (a, b) => b.potential - a.potential || b.ovr - a.ovr,
  )[0]!;
  const link = page.links.find(({ to }) => to === "/transfers")!;
  link.onClick!();
  expect(marketWish()).toEqual({ kind: "search", pos: best.pos, minOvr: best.ovr });
});

it.each(["pt-BR", "en", "es"] as const)("leaves no gap in the words in %s", (lang) => {
  expect(read(career, lang)).not.toMatch(/undefined|NaN|\{\w+\}/);
  expect(read(runScouting(career), lang)).not.toMatch(/undefined|NaN|\{\w+\}/);
});

it("shows the personality the report was sold with, also in an old career", () => {
  const paid = runPremiumScouting(career, "pago");
  const page = read(paid);
  expect(page.match(/Personalidade: \S+/g)).toHaveLength(5);
  // Nothing new goes into the save.
  expect(Object.keys(paid.scoutReports[0]!)).not.toContain("personality");
  expect(read(paid, "en")).toContain("Personality: ");
  // A player who is in no squad anymore only loses the line.
  const gone = { ...paid, scoutReports: [{ ...paid.scoutReports[0]!, playerId: "saiu" }] };
  expect(read(gone)).not.toContain("Personalidade");
});
