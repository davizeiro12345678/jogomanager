import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { careerMatchEligibilityInput, getMatchEligibilityFailure } from "@/game/match-eligibility";

const language = vi.hoisted(() => ({ lang: "pt-BR" }));
vi.mock("@/i18n/context", () => ({ useT: () => language }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: string }) =>
    createElement("a", { href: to }, children),
}));

import { LineupBlocked } from "./LineupBlocked";

it("names who cannot play, in the player's language, and leads to the squad", () => {
  const career = structuredClone(initCareer("bra", "fla", "Marina Duarte"));
  const [injured, suspended, fit] = career.lineup.slice(1, 4).map((id) => career.players[id]!);
  injured!.injuryWeeks = 3;
  suspended!.suspended = true;
  const failure = getMatchEligibilityFailure(careerMatchEligibilityInput(career))!;
  const starters = career.lineup.map((id) => career.players[id]!);
  const show = () =>
    renderToStaticMarkup(createElement(LineupBlocked, { code: failure.code, starters }));

  const page = show();
  expect(page).toContain(injured!.name);
  expect(page).toContain("lesionado, volta em 3 semanas");
  expect(page).toContain(suspended!.name);
  expect(page).toContain("suspenso neste jogo");
  expect(page).not.toContain(fit!.name);
  expect(page).toContain('href="/squad"');
  language.lang = "en";
  expect(show()).toContain("injured, back in 3 weeks");
});
