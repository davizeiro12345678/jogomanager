import type { Side } from "./sim-contracts";
import type { MatchEventLog } from "./types";

/** A made-up subject, used when the simulation lost track of who shot. */
const NOBODY = /^O (?:atacante|goleiro|chute)$/;

/** Whose moment it is. The match counts a save for the team that shot. */
export const eventTeam = ({ type, side }: Pick<MatchEventLog, "type" | "side">): Side => {
  const mine = side === "away" ? "away" : "home";
  return type === "save" ? (mine === "home" ? "away" : "home") : mine;
};

/** Who the narrator names: the scorer, the keeper or the one who shot. */
export function eventPlayer({ type, text }: Pick<MatchEventLog, "type" | "text">) {
  if (type !== "goal" && type !== "save" && type !== "shot") return undefined;
  const name = /^(?:GOL! )?(.+?) (?:marca para|faz a defesa|finaliza|cabeceia)/.exec(text)?.[1];
  // The voice service takes names of up to 36 characters.
  return name && !NOBODY.test(name) && name.length <= 36 ? name : undefined;
}
