import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: null, settling: null, saving: false, update: () => true }),
}));

import { TacticsBoard } from "./TacticsBoard";

const career = initCareer("bra", "fla", "Ana");
const board = (lang: Lang, lineup = career.lineup) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(TacticsBoard, { career: { ...career, lineup } }),
    ),
  );
const names = (html: string) => [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]!);

it.each([
  ["pt-BR", "Campo com a formação 4-3-3", "Passar para ", "Com a bola: ", "ZAG"],
  ["en", "Pitch with the 4-3-3 formation", "Pass to ", "On the ball: ", "CB"],
  ["es", "Campo con la formación 4-3-3", "Pasar a ", "Con el balón: ", "DFC"],
] as const)("names the board in %s", (lang, pitch, pass, ball, back) => {
  const labels = names(board(lang));
  const player = (index: number) => career.players[career.lineup[index]!]!.name;
  expect(labels).toContain(pitch);
  // The eleven without the goalkeeper and the player on the ball.
  expect(labels.filter((label) => label.startsWith(pass))).toHaveLength(9);
  expect(labels.filter((label) => label.startsWith(ball))).toHaveLength(1);
  expect(labels.some((label) => label.startsWith(pass) && label.endsWith(`, ${back}`))).toBe(true);
  expect(labels.join("|")).toContain(player(2));
  if (lang !== "pt-BR") expect(labels.join("|")).not.toMatch(/formação|Passar para|Com a bola/);
});

it("writes an empty place with the short name of that language", () => {
  expect(board("en", career.lineup.slice(0, 10))).toContain(">RW</text>");
});
