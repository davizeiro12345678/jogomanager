export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** More comings and goings than this is another list, not a change in this one. */
const FEW = 8;
/** A longer list is replaced at once: that many moving rows explain nothing. */
const LONG = 100;

/**
 * What an animation should explain between two pictures of the same list: who
 * left, who arrived, and who has to slide because of it. Nothing at all when
 * the list was filled for the first time, filtered or exchanged.
 */
export function listChanges<Item>(
  before: ReadonlyMap<Item, Place>,
  after: ReadonlyMap<Item, Place>,
) {
  const left = [...before.keys()].filter((item) => !after.has(item));
  const arrived = [...after.keys()].filter((item) => !before.has(item));
  const moved = [...after].flatMap(([item, to]) => {
    const from = before.get(item);
    return from && (from.x !== to.x || from.y !== to.y)
      ? [{ item, x: from.x - to.x, y: from.y - to.y }]
      : [];
  });
  const exchanged =
    left.length + arrived.length > FEW ||
    after.size > LONG ||
    (before.size === 0 && arrived.length > 1);
  return exchanged ? { left: [], arrived: [], moved: [] } : { left, arrived, moved };
}
