import type { Slot } from "@/game/formations";

/*
 * Heights in percent of the smallest pitch the page draws, 464 px. A place is a
 * 36 px shirt over an 18 px name, 54 px in all.
 */
const NAME = 3.9;
const PLACE = 11.7;

export interface PitchPlace {
  /** From -1 (left line) to 1 (right line). */
  side: number;
  /** Percent from the top of the pitch. */
  top: number;
  /** How far the nearest name on the same line stands; both names share it. */
  beside: number;
  /** How far the nearest shirt right under this name stands. */
  below: number;
}

/** Where each starter stands, and the width his name may use there. */
export function pitchPlaces(slots: readonly Pick<Slot, "pos" | "x" | "z">[]): PitchPlace[] {
  const spots = slots.map(({ pos, x, z }) => ({
    side: z,
    // A step behind his line, so no defender covers the goalkeeper.
    top: pos === "GK" ? 92 : 50 - x * 42,
  }));
  return spots.map((spot, index) => {
    const nearest = (from: number, to: number) =>
      spots.reduce((least, other, i) => {
        const lower = other.top - spot.top;
        return i === index || lower <= from || lower >= to
          ? least
          : Math.min(least, Math.abs(other.side - spot.side));
      }, 2);
    return { ...spot, beside: nearest(-NAME, NAME), below: nearest(0, PLACE) };
  });
}
