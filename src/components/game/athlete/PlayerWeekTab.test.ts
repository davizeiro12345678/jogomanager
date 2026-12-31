import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CLUBS } from "@/game/data/leagues";
import { acceptOffer, advanceWeek, createAthlete } from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";
import { WeekTab } from "./PlayerWeekTab";

const [from, , to] = Object.values(CLUBS).filter((club) => club.league === "bra");
const start = createAthlete({
  slot: 1,
  name: "Teste da Silva",
  nickname: "Teste",
  nation: "Brasil",
  hometown: "Rio",
  position: "ATA",
  foot: "direito",
  heightCm: 182,
  build: "atletico",
  personality: "profissional",
  origin: "base",
  clubId: from!.id,
  shirtNumber: 9,
  appearance: { skin: 2, hair: 1, hairColor: 0, beard: 0, boots: 0 },
} as Parameters<typeof createAthlete>[0]);
const draw = (state: PlayerCareerState) =>
  renderToStaticMarkup(createElement(WeekTab, { state, commit: () => undefined }));

describe("the week of an athlete", () => {
  it("asks nothing of someone who cannot play", () => {
    expect(draw(start)).toContain("mais seguro");
    const hurt = { ...start, injury: { label: "Entorse no tornozelo", weeksLeft: 3 } };
    expect(draw(hurt)).not.toContain("mais seguro");
  });

  it("keeps the last match with the club it was played for", () => {
    let state = start;
    for (let i = 0; i < 12 && !state.lastMatch?.minutes; i++)
      state = advanceWeek(state, { focus: ["tecnico"], intensity: "leve", choices: {} });
    expect(state.lastMatch!.minutes).toBeGreaterThan(0);
    const offer = { id: "o", clubId: to!.id, salary: 1000, years: 2, loan: false };
    const moved = acceptOffer({ ...state, offers: [offer] }, "o");
    const score = draw(moved).match(/athlete-score">([^<]*)/)![1]!;
    expect(score.startsWith(from!.short)).toBe(true);
  });
});
