import { fillMessage } from "./feature-messages";

/**
 * Older match rules write "explode em a trave", and send a side back and forward
 * at once at half-time. Their sentences are part of the replays, so they are put
 * right when they are shown.
 */
export const portugueseCommentary = (sentence: string) =>
  sentence
    .replace(/ explode em ([ao]) /, " explode n$1 ")
    .replace(/ recua e (fecha o meio e se lança ao ataque\.)$/, " $1");

const ONE: Record<string, string> = {
  jogos: "jogo",
  gols: "gol",
  assistências: "assistência",
  partidos: "partido",
  goles: "gol",
  asistencias: "asistencia",
  matches: "match",
  goals: "goal",
  assists: "assist",
};
/** The game counts "1 assistências" when it fills in a sentence. */
const countOne = (sentence: string) =>
  sentence.replace(
    /(?<![\d.,])1 (jogos|gols|assistências|partidos|goles|asistencias|matches|goals|assists)(?!\p{L})/gu,
    (_, word: string) => `1 ${ONE[word]}`,
  );

/**
 * The game saves "€29.8M" and "nota 7.3"; Portuguese and Spanish write "€29,8M" and
 * "nota 7,3", like every other screen.
 */
export const commaMoney = (sentence: string) =>
  agree(countOne(sentence))
    .replace(/(€\d+)\.(\d+M)/g, "$1,$2")
    .replace(/(nota (?:m[ée]dia )?\d+)\.(\d+)/g, "$1,$2");

/** The game writes "da {name}" for every competition; some names are masculine or plural. */
const agree = (sentence: string) =>
  sentence
    .replace(/ na (Oitavas|Quartas) /g, " nas $1 ")
    .replace(
      /( d| conquistou | para )a (Brasileirão|Campeonato|Mundial)(?!\p{L})/gu,
      (_, before: string, name: string) => `${before}o ${name}`,
    );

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
      known.set(text, said && (english ? countOne(said) : commaMoney(said)));
    }
    return known.get(text)!;
  };
}
