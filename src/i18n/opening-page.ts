/**
 * What the page that opens the visit still needs. The server sent it complete;
 * the browser may only take over once it has the same words and the same parts,
 * or the content would vanish until they arrive.
 */
let waiting: Promise<unknown>[] | undefined = [];

/** A part of the page that comes in a file of its own. */
export function expectPart(load: () => unknown) {
  if (typeof document !== "undefined" && waiting) waiting.push(Promise.resolve(load()));
}

/** The words of a page, for who does not read it in Portuguese. */
export function expectWords(load: () => unknown) {
  if (typeof document !== "undefined" && document.documentElement.dataset["uiLang"])
    expectPart(load);
}

/** A part that arrives may ask for words of its own. */
export async function openingPage() {
  while (waiting?.length) await Promise.all(waiting.splice(0));
  waiting = undefined;
}
