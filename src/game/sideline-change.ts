export type ShirtNumber = { id: string; number: number };

/**
 * The change the fourth official announces: a stranger in a known place came off
 * the bench. When both sides change at once the board shows the last pair.
 * Updates `roster` in place and allocates only when somebody moved.
 */
export function readChange(roster: ShirtNumber[], players: readonly ShirtNumber[]) {
  let change: { on: number; off: number } | null = null;
  let strangers = 0;
  // The first line-up, or a team that lost a man, is no change.
  if (roster.length === players.length)
    for (let i = 0; i < players.length; i++) {
      const { id, number } = players[i]!;
      if (roster[i]!.id !== id && roster.every((known) => known.id !== id)) {
        change = { on: number, off: roster[i]!.number };
        strangers++;
      }
    }
  for (let i = 0; i < players.length; i++) {
    const { id, number } = players[i]!;
    if (roster[i]?.id !== id) roster[i] = { id, number };
  }
  roster.length = players.length;
  // Nobody changes half a team at once: that is another match.
  return strangers * 2 > players.length ? null : change;
}
