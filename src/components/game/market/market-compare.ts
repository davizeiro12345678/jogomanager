/**
 * Reads of the save that put a figure of the market beside what the club already
 * has. Pure: every consequence comes from the same function that applies it, so
 * the page cannot promise something else than what the game does.
 */
import { agentConversation } from "@/game/agent";
import { acceptOffer, rejectOffer } from "@/game/career";
import { quoteContract } from "@/game/economy-contracts";
import { safeMoney } from "@/game/financial-inputs";
import { playerForDisplay } from "@/game/player-development";
import { askingPrice, quoteRealSigning, type RealTarget, wageAsk } from "@/game/realMarket";
import type { CareerState, Player, Position, TransferOffer } from "@/game/types";

/** Nobody leaves a squad of this size: the rule of sellToClub, releasePlayer and acceptOffer. */
export const MINIMUM_SQUAD = 16;

/** Whole percent between an amount and the value: -22 is 22% below. Null without a value. */
export function percentFromValue(amount: number, value: number): number | null {
  if (!(value > 0) || !Number.isFinite(amount)) return null;
  // A rounding of zero can come out as -0, which would be read as "below".
  return Math.round((amount / value - 1) * 100) || 0;
}

/** The eleven with the levels the player sees on the other pages. */
const startersOf = (career: CareerState): Player[] =>
  career.lineup.flatMap((id) => {
    const player = career.players[id];
    return player ? [playerForDisplay(player, career)] : [];
  });

/** Whoever arrives takes the place of the weakest starter of the position. */
export function weakestStarter(career: CareerState, pos: Position): Player | null {
  return startersOf(career)
    .filter((player) => player.pos === pos)
    .reduce<Player | null>(
      (weak, player) => (!weak || player.ovr < weak.ovr ? player : weak),
      null,
    );
}

export interface SectorLevel {
  pos: Position;
  level: number;
  /** The average of the whole eleven. */
  team: number;
}

/** The position whose starters have the lowest average level. */
export function weakestSector(career: CareerState): SectorLevel | null {
  const starters = startersOf(career);
  const mean = (players: Player[]) =>
    players.reduce((sum, player) => sum + player.ovr, 0) / players.length;
  const sectors = (["GK", "DF", "MF", "FW"] as const).flatMap((pos) => {
    const players = starters.filter((player) => player.pos === pos);
    return players.length ? [{ pos, level: mean(players) }] : [];
  });
  if (!sectors.length) return null;
  const weakest = sectors.reduce((a, b) => (b.level < a.level ? b : a));
  return {
    pos: weakest.pos,
    level: Math.round(weakest.level),
    team: Math.round(mean(starters)),
  };
}

export interface OfferReading {
  player: Player;
  /** Whole percent of the offer above (or below, negative) the value. */
  percent: number | null;
  starter: boolean;
  /** Who takes the starter's place; null for a reserve, or when nobody can. */
  heir: Player | null;
  /** The rules of the game let him leave now. */
  allowed: boolean;
  cashAfter: number;
  /** Points of approval the supporters take away. */
  fansLost: number;
  /** Morale the player loses when the club says no. */
  moraleLost: number;
}

/** What selling to this club would mean, read from the career after the sale. */
export function readOffer(career: CareerState, offer: TransferOffer): OfferReading {
  const player = playerForDisplay(career.players[offer.playerId]!, career);
  const after = acceptOffer(career, offer.id);
  const allowed = after !== career;
  const slot = career.lineup.indexOf(player.id);
  // The vacancy keeps its place in the eleven, so the same slot names the heir.
  const heir =
    allowed && slot >= 0 && after.lineup.length === career.lineup.length
      ? after.players[after.lineup[slot]!]
      : undefined;
  return {
    player,
    percent: percentFromValue(offer.amount, player.value),
    starter: slot >= 0,
    heir: heir ? playerForDisplay(heir, career) : null,
    allowed,
    cashAfter: after.finances.budget,
    fansLost: Math.round((career.fanApproval ?? 0) - (after.fanApproval ?? 0)),
    moraleLost: Math.round(
      player.morale - rejectOffer(career, offer.id).players[player.id]!.morale,
    ),
  };
}

/** Cash left once four weeks of bills are kept, which is what the club may spend. */
export const freeCash = (career: CareerState): number =>
  safeMoney(career.finances.budget - quoteContract(career, 0, 0, 0).reserveRequired);

export interface TargetReading {
  ask: number;
  wage: number;
  rival: Player | null;
  /** Levels above (or below, negative) the rival. */
  gain: number;
  /** Money short of the deal at the asking price; zero when the club can pay. */
  missing: number;
}

/** The asking price with everything the signature costs, against the squad and the cash. */
export function readTarget(career: CareerState, target: RealTarget): TargetReading {
  const ask = askingPrice(target, career);
  const wage = wageAsk(target);
  const agentFee = safeMoney(ask * (agentConversation(target.id).agent.feePct / 100));
  const quote = quoteRealSigning(career, target, { fee: ask, wage, agentFee });
  const rival = weakestStarter(career, target.pos);
  return {
    ask,
    wage,
    rival,
    gain: rival ? target.ovr - rival.ovr : 0,
    missing: Math.max(
      0,
      safeMoney(quote.upfrontCost + quote.reserveRequired - career.finances.budget),
    ),
  };
}
