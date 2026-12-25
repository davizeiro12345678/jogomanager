import type { TeamTalkKind } from "@/game/sim-contracts";

/** What `applyTeamTalk` gives each choice; half-time-talk.test.ts keeps them equal. */
export const TALK_EFFECTS: Record<TeamTalkKind, { morale: number; stamina: number }> = {
  motivar: { morale: 6, stamina: 2 },
  cobrar: { morale: -2, stamina: 6 },
  poupar: { morale: 1, stamina: 8 },
};
