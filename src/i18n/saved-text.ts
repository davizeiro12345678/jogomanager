import { fillMessage } from "./feature-messages";

/**
 * Older match rules write "explode em a trave". Their sentences are part of the
 * replays, so the contraction is made when they are shown.
 */
export const portugueseCommentary = (sentence: string) =>
  sentence.replace(/ explode em ([ao]) /, " explode n$1 ");

/** The game saves "€29.8M"; Portuguese and Spanish write "€29,8M", like every other screen. */
export const commaMoney = (sentence: string) => sentence.replace(/(€\d+)\.(\d+M)/g, "$1,$2");

/** Null when the sentence is not one the game writes. */
type Say = (text: string) => string | null;

/** `{n}` and `{k}` are numbers; any other part is a name, a score or a saved word. */
const part = (slot: string) => (slot === "n" || slot === "k" ? "([\\d.,/—]+)" : "(.+?)");
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The game writes its news, memories, decisions and match commentary in
 * Portuguese, and saves them that way. They are translated only when shown:
 * saves, replays and the server see the same text as before, and careers
 * started long ago are translated too.
 *
 * Each line is `Portuguese|translation`; `{x}` is a part the game fills in.
 */
export function savedTextReader(lines: string, english = false): Say {
  const patterns = lines
    .split("\n")
    .map((line) => {
      const [from = "", to = ""] = line.split("|");
      // Fixed words at the even places, the names of the parts at the odd ones.
      const pieces = from.split(/\{(\w+)\}/);
      return {
        to,
        slots: pieces.filter((_, index) => index % 2),
        weight: pieces.filter((_, index) => index % 2 === 0).join("").length,
        match: new RegExp(
          `^${pieces.map((piece, index) => (index % 2 ? part(piece) : literal(piece))).join("")}$`,
        ),
      };
    })
    // The sentence with more fixed words says more than one that fits anything.
    .sort((a, b) => b.weight - a.weight);

  /** Part of a sentence: a saved word, one the game wrote in lower case, or a name. */
  const filling = (words: string) => {
    const said = whole(words);
    if (said !== null) return said;
    const inside = whole(words.charAt(0).toUpperCase() + words.slice(1));
    return inside === null ? words : inside.charAt(0).toLowerCase() + inside.slice(1);
  };

  const whole = (text: string): string | null => {
    for (const { to, slots, match } of patterns) {
      const found = match.exec(text);
      if (!found) continue;
      const values: Record<string, string> = {};
      slots.forEach((slot, index) => {
        const words = found[index + 1]!;
        // `{k}` is a number the game grouped the Portuguese way: 45.000.
        values[slot] = slot !== "k" ? filling(words) : english ? words.replace(/\./g, ",") : words;
      });
      return fillMessage(to, values);
    }
    return null;
  };

  const known = new Map<string, string | null>();
  return (text) => {
    if (!known.has(text)) {
      // Some details join sentences, and some sentences only make sense together.
      // Half a translation reads worse than none.
      const parts = text.split(/(?<=[.!?]) /).map(whole);
      const said = parts.includes(null) ? whole(text) : parts.join(" ");
      known.set(text, said && !english ? commaMoney(said) : said);
    }
    return known.get(text)!;
  };
}
