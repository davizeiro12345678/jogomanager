/** The place a board asks for: 1 to 15, and never one that the last club would reach. */
export function boardObjective(place: number, clubs: number): number {
  return Math.max(1, Math.min(15, Math.round(place), clubs - 1));
}

/** What a board expects from a club of this strength. */
export const objectiveForStrength = (strength: number, clubs: number) =>
  boardObjective((96 - strength) / 4, clubs);
