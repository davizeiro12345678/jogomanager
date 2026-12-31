import { describe, expect, it } from "vitest";

import { initCareer } from "@/game/career";
import { LEAGUES } from "@/game/data/leagues";
import { type Grievance, talkTo, type TalkAction } from "@/game/unhappy";
import { talkAnswer, talkMessages } from "./talk-messages";

const league = LEAGUES[0]!;
const ACTIONS: TalkAction[] = ["elogiar", "prometer", "multar", "liberar"];

describe("dressing-room talks", () => {
  it.each(["pt-BR", "en", "es"] as const)("says in %s the same morale the talk applies", (lang) => {
    const words = talkMessages(lang);
    const heard = new Set<string>();
    for (let round = 1; round <= 40; round++) {
      const career = { ...initCareer(league.id, league.clubs[0]!.id, "Teste"), round };
      const player = Object.values(career.players)[round % 11]!;
      const grievance: Grievance = { pid: player.id, reason: "minutos", level: 2, detail: "" };
      for (const action of ACTIONS) {
        const { ok, moraleDelta } = talkTo(career, player, grievance, action);
        const sign = moraleDelta > 0 ? `+${moraleDelta}` : `${moraleDelta}`;
        expect(talkAnswer(action, ok, words)).toContain(` ${sign}.`);
        heard.add(`${action}${ok}`);
      }
    }
    // Every answer but the refusal that does not exist came up.
    expect(heard.size).toBe(7);
  });
});
