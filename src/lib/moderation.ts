/**
 * Chat moderation rules shared by the browser (instant feedback) and the
 * server (authoritative check in `sendChatMessage`). The server result is the
 * only one that matters: the browser copy can be bypassed.
 */

const BLOCKED_TERMS = [
  // pt-BR
  "arrombado",
  "babaca",
  "bosta",
  "buceta",
  "caralho",
  "corno",
  "cuzao",
  "desgraca",
  "filho da puta",
  "fdp",
  "foda se",
  "imbecil",
  "merda",
  "otario",
  "pau no cu",
  "porra",
  "puta",
  "retardado",
  "vadia",
  "viado",
  "vsf",
  "macaco",
  // es
  "pendejo",
  "cabron",
  "hijo de puta",
  "mierda",
  "maricon",
  // en
  "asshole",
  "bastard",
  "bitch",
  "bullshit",
  "cunt",
  "dick",
  "fuck",
  "nigger",
  "nigga",
  "retard",
  "shit",
  "slut",
  "whore",
];

/** Leetspeak and look-alike characters people use to slip past filters. */
const LOOKALIKES: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  $: "s",
};

/** Characters that can hide a token without adding visible content. */
const INVISIBLE_FORMAT_CHARACTERS =
  /[\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff]/g;

/** Common Cyrillic/Greek look-alikes used to disguise ASCII words. */
const UNICODE_LOOKALIKES: Record<string, string> = {
  "\u0430": "a",
  "\u0435": "e",
  "\u043a": "k",
  "\u043c": "m",
  "\u043e": "o",
  "\u0440": "p",
  "\u0441": "c",
  "\u0442": "t",
  "\u0445": "x",
  "\u0443": "y",
  "\u0456": "i",
  "\u0458": "j",
  "\u0455": "s",
  "\u04bb": "h",
  "\u03b1": "a",
  "\u03b5": "e",
  "\u03bf": "o",
  "\u03c1": "p",
  "\u03c4": "t",
  "\u03c7": "x",
  "\u03bd": "v",
};

/** Normalization shared by profanity and anti-phishing detectors. */
const UNICODE_CONFUSABLES =
  /[\u0430\u0435\u043a\u043c\u043e\u0440\u0441\u0442\u0445\u0443\u0456\u0458\u0455\u04bb\u03b1\u03b5\u03bf\u03c1\u03c4\u03c7\u03bd]/gu;

function visibleSafetyText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(INVISIBLE_FORMAT_CHARACTERS, "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(UNICODE_CONFUSABLES, (c) => UNICODE_LOOKALIKES[c] ?? c);
}

/** Canonicalize compatibility forms, accents, invisibles and look-alikes. */
export function normalizeForModeration(text: string): string {
  return visibleSafetyText(text).replace(/[0-9@$]/g, (c) => LOOKALIKES[c] ?? c);
}

/** Letters only, with runs of the same letter collapsed ("poorrraaa" -> "pora"). */
function squash(text: string): string {
  return text.replace(/[^a-z]/g, "").replace(/(.)\1+/g, "$1");
}

/** Words split on anything that is not a letter, each squashed. */
function words(text: string): string[] {
  return text
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((w) => w.replace(/(.)\1+/g, "$1"));
}

const SQUASHED_TERMS = BLOCKED_TERMS.map((t) => squash(normalizeForModeration(t)));
const SINGLE_WORD_TERMS = new Set(
  SQUASHED_TERMS.filter((_, i) => !BLOCKED_TERMS[i]?.includes(" ")),
);
const PHRASE_TERMS = SQUASHED_TERMS.filter((_, i) => BLOCKED_TERMS[i]?.includes(" "));
/** Long terms are matched even when glued to other letters inside one word. */
const MIN_EMBEDDED_LENGTH = 5;

/**
 * Insults that also sit inside everyday words: "desviado", "aliviado",
 * "invadia", "notário", "retardou". They count only where a word starts, alone
 * or after a word people glue to them ("seuviado"), in every gender and number.
 */
const WORD_START_TERMS = new Set(["viado", "vadia", "otario", "retard"]);
const WORD_START =
  /^(?:[st]eus?|[st]uas?|que|umas?|um|uns|voce|vc)?(?:viad(?:[ao]|inh)|vadia|otari[ao]|retard(?:ad|ed|s?$))/;
const EMBEDDED_TERMS = [...SINGLE_WORD_TERMS].filter(
  (t) => t.length >= MIN_EMBEDDED_LENGTH && !WORD_START_TERMS.has(t),
);

/**
 * Ordinary words that contain a blocked term when squashed, so matching them
 * would mute fans for normal football talk ("Nigéria", "Níger").
 */
const BENIGN_WORDS = new Set([
  "niger",
  "nigeria",
  "nigeriano",
  "nigeriana",
  "nigerianos",
  "nigerianas",
]);

/** True when the text contains a blocked term, including disguised spellings. */
export function containsProfanity(text: string): boolean {
  const normalized = normalizeForModeration(text);
  const found = words(normalized).some(
    (w) =>
      !BENIGN_WORDS.has(w) &&
      (SINGLE_WORD_TERMS.has(w) ||
        WORD_START.test(w) ||
        // Glued to other letters inside one word: "seucaralho".
        EMBEDDED_TERMS.some((t) => w.includes(t))),
  );
  if (found) return true;
  // Letter-by-letter spellings: "p.o.r.r.a", "p o r r a".
  const spelled = normalized.match(/(?:\b[a-z]\b[^a-z]*){3,}/g) ?? [];
  if (spelled.some((run) => SINGLE_WORD_TERMS.has(squash(run)))) return true;
  // Multi-word phrases, with or without separators: "filho-da-puta", "filhodaputa".
  const glued = squash(normalized);
  return PHRASE_TERMS.some((t) => glued.includes(t));
}

/** Repeat comparison keeps letter runs, so "gol" and "goool" are not the same message. */
function repeatKey(text: string): string {
  return normalizeForModeration(text).replace(/[^a-z]/g, "");
}

export type ModerationReason = "profanity" | "link" | "contact" | "shouting" | "repeated";

const LINK =
  /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|gg|xyz|br|me|ly|app|dev|site|live|online|club|info|biz|co|ai|top|click|store|shop|fun)\b|discord\.gg)/i;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
/** Eight or more digits, allowing spaces, dots, dashes and parentheses between them. */
const PHONE = /(?:\d[\s().-]{0,4}){8,}/;
/** Digits of football, not of a phone: a season ("2026-2027") or formations ("4-3-3 3-5-2"). */
const SEASON_OR_FORMATIONS =
  /(?:19|20)\d{2}-(?:19|20)\d{2}(?![\s().-]{0,4}\d)|\d(?:-\d){2,3}(?:\s+\d(?:-\d){2,3})*(?![\s().-]{0,4}\d)/g;

/** Only following years and lines that add up to ten outfield players are left out. */
function withoutFootballNumbers(text: string): string {
  return text.replace(SEASON_OR_FORMATIONS, (match, at: number) => {
    // More digits right before it: this is the end of a longer number.
    if (/\d[\s().-]{0,4}$/.test(text.slice(0, at))) return match;
    const football = match.split(/\s+/).every((part) => {
      const numbers = part.split("-").map(Number);
      return numbers.length === 2
        ? numbers[1] === numbers[0]! + 1
        : numbers.reduce((sum, n) => sum + n, 0) === 10;
    });
    return football ? " " : match;
  });
}

/** Minimum letters before the all-caps rule applies, so "GOL!" is allowed. */
const SHOUTING_MIN_LETTERS = 12;

/**
 * Checks one message. Returns the first rule it breaks, or null when allowed.
 * `previous` holds the sender's recent messages for the repeat rule.
 */
export function moderateMessage(
  text: string,
  previous: readonly string[] = [],
): ModerationReason | null {
  if (containsProfanity(text)) return "profanity";
  // Normalize contacts separately from profanity: leetspeak substitutions would
  // destroy digits and @, while compatibility forms and invisibles hide both.
  // Confusable letters can disguise phishing links and contacts as well as
  // offensive words; keep digits and @ unchanged for the contact detectors.
  const visible = visibleSafetyText(text);
  if (EMAIL.test(visible) || PHONE.test(withoutFootballNumbers(visible))) return "contact";
  if (LINK.test(visible)) return "link";
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (
    letters.length >= SHOUTING_MIN_LETTERS &&
    letters === letters.toUpperCase() &&
    letters !== letters.toLowerCase()
  )
    return "shouting";
  const key = repeatKey(text);
  if (key && previous.some((p) => repeatKey(p) === key)) return "repeated";
  return null;
}

/** Human-friendly pt-BR messages for each blocked reason. */
export const MODERATION_MESSAGES: Record<ModerationReason, string> = {
  profanity: "Sua mensagem contém termos não permitidos no chat. Ajuste o texto e tente novamente.",
  link: "Links não são permitidos no chat, para proteger os jogadores contra golpes.",
  contact: "Não compartilhe telefone ou e-mail no chat. Seus dados ficam mais seguros assim.",
  shouting: "Escreva sem usar só letras maiúsculas.",
  repeated: "Você já enviou essa mensagem. Evite repetir.",
};

export const PROFANITY_BLOCKED_MESSAGE = MODERATION_MESSAGES.profanity;
