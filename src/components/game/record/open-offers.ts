import type { TransferOffer } from "@/game/types";

type Now = { season: number; round: number };
type Timing = Pick<TransferOffer, "season" | "round" | "expiresRound">;

/**
 * The offers that can still be answered. The same line as `isOfferInCurrentWindow`,
 * whose module brings the whole career engine along: the press room would download
 * 40 KB to show one link. open-offers.test.ts holds the two together.
 */
export const stillOpen = ({ season, round }: Now, offer: Timing) =>
  offer.season === season && offer.round <= round && round <= offer.expiresRound;
