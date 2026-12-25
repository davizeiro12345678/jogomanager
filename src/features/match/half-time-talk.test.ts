import { expect, it } from "vitest";

import { MatchSim } from "@/game/sim";
import { buildTeamSetup } from "@/game/quickMatch";
import type { TeamTalkKind } from "@/game/sim-contracts";
import { TALK_EFFECTS } from "./talk-effects";

it.each(Object.keys(TALK_EFFECTS) as TeamTalkKind[])(
  "promises for %s what the match does",
  (kind) => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), `talk-${kind}`);
    const morale = sim.home.morale ?? 70;
    for (const player of sim.players) player.stamina = 50;
    expect(sim.applyTeamTalk("home", kind)).toBe(true);
    const tired = sim.players.filter((player) => player.side === "home");
    expect(tired.every((player) => player.stamina === 50 + TALK_EFFECTS[kind].stamina)).toBe(true);
    expect((sim.home.morale ?? 70) - morale).toBe(TALK_EFFECTS[kind].morale);
  },
);
