import type { Position } from "@/game/types";

/** What another page asks the market to show when it opens. */
export type MarketWish =
  | { kind: "search"; pos: Position; minOvr: number }
  /** The squad by wage, to cut the bill. */
  | { kind: "wages" };

/*
 * Kept while the game is open and read once: the address and the save do not
 * carry a filter that only makes sense on the way from one page to the other.
 */
let wish: MarketWish | null = null;

export function askMarket(next: MarketWish): void {
  wish = next;
}

/** Reads without forgetting: React may ask for a first state twice. */
export const marketWish = (): MarketWish | null => wish;

/** The page showed it: coming back later starts from the usual filters. */
export function forgetWish(): void {
  wish = null;
}
