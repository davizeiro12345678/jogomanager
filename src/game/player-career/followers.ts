/** More people than follow any athlete today. */
export const MAX_FOLLOWERS = 700_000_000;

/** Compound growth that slows down as the audience runs out. */
export function growFollowers(followers: number, rate: number): number {
  const room = Math.max(0, 1 - followers / MAX_FOLLOWERS);
  return Math.min(MAX_FOLLOWERS, Math.round(followers * (1 + rate * room)));
}

/** Saves made before the limit can hold any number, or none after an overflow. */
export const realFollowers = (followers: number): number =>
  Number.isFinite(followers) ? Math.min(followers, MAX_FOLLOWERS) : MAX_FOLLOWERS;
