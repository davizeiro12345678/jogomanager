/**
 * How the phone menu follows a finger. It reads pointer events, which a mouse
 * sends too: with touch events alone, `filterTaps` never sees a mouse press
 * start and throws away its click, so on a computer with a touch screen no link
 * of the menu would open.
 */
export const MENU_SWIPE = { axis: "x", filterTaps: true } as const;
