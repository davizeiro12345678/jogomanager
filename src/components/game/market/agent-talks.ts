import type { AgentState } from "@/game/agent";
import type { CareerState } from "@/game/types";

/** What was said with an agent, and the fee on the table. */
export interface AgentTalk {
  conv: AgentState;
  attempt: number;
  log: string[];
  fee: number;
  agreed: boolean;
}

/*
 * An agent who left "comes back in another round": closing the dialog must not
 * bring him back sooner. Only the current round is kept, and only while the game
 * is open, so the save does not carry conversations.
 */
let table = { round: "", talks: new Map<string, AgentTalk>() };

const roundOf = (career: CareerState) =>
  [career.world?.seed ?? career.clubId, career.season, career.round].join(":");

export function keptTalk(career: CareerState, targetId: string): AgentTalk | undefined {
  return table.round === roundOf(career) ? table.talks.get(targetId) : undefined;
}

export function keepTalk(career: CareerState, targetId: string, talk: AgentTalk): void {
  const round = roundOf(career);
  if (table.round !== round) table = { round, talks: new Map() };
  table.talks.set(targetId, talk);
}

/** The deal was signed: there is nothing left to talk about. */
export function endTalk(targetId: string): void {
  table.talks.delete(targetId);
}
