type Box = Pick<DOMRect, "top" | "bottom">;

/** Kept clear of the soft end of the list, so the row found is read in full. */
const CLEAR = 40;

/**
 * Scrolls a list the least that shows one of its rows. `scrollIntoView` would
 * also move the page behind the list, which has its own place to keep.
 */
export function revealInList(
  list: { scrollTop: number; getBoundingClientRect(): Box },
  row: { getBoundingClientRect(): Box } | null | undefined,
) {
  if (!row) return;
  const frame = list.getBoundingClientRect();
  const { top, bottom } = row.getBoundingClientRect();
  if (top < frame.top) list.scrollTop += top - frame.top;
  else if (bottom > frame.bottom - CLEAR) list.scrollTop += bottom - (frame.bottom - CLEAR);
}
