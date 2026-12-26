import type { Lang } from "./locale-catalog";

export type FeatureMessages<K extends string> = Readonly<
  Record<"pt" | "en" | "es", Readonly<Record<K, string>>>
>;

type Values = Readonly<Record<string, string | number>>;

/**
 * What a language with a dictionary brings. It is made by `dictionary.ts`, which
 * arrives with the dictionary: readers of Portuguese, English and Spanish
 * download none of it.
 */
export interface SpokenLanguage {
  readonly dir: "ltr" | "rtl";
  readonly translate: (
    shown: object,
    source: { readonly en: object; readonly pt: object },
  ) => object;
}
const spoken = new Map<Lang, SpokenLanguage>();
let chooseForms: ((message: string, values: Values) => string) | undefined;

export function addLanguage(lang: Lang, language: SpokenLanguage, forms: typeof chooseForms) {
  spoken.set(lang, language);
  chooseForms = forms;
}

export const hasDictionary = (lang: Lang) => spoken.has(lang);

export function featureMessageLanguage(lang: Lang): "pt" | "en" | "es" {
  return lang.startsWith("pt") ? "pt" : lang === "es" ? "es" : "en";
}

/**
 * Catalog words, of any shape, in the language of the reader. What its
 * dictionary does not say stays as in `shown`.
 */
export function translateWords<Words extends object>(
  lang: Lang,
  shown: Words,
  source: { readonly en: Words; readonly pt: Words },
): Words {
  return (spoken.get(lang)?.translate(shown, source) ?? shown) as Words;
}

/** Portuguese, English and Spanish live in the catalog; the others fall back to English. */
export function featureMessages<K extends string>(
  lang: Lang,
  messages: FeatureMessages<K>,
): Readonly<Record<K, string>> {
  return translateWords(lang, messages[featureMessageLanguage(lang)], messages);
}

/** The `lang` and `dir` of an element that shows catalog words: `<main {...wordsIn(lang)}>`. */
export function wordsIn(lang: Lang): { lang: string; dir: "ltr" | "rtl" } {
  const dir = spoken.get(lang)?.dir;
  return dir ? { lang, dir } : { lang: featureMessageLanguage(lang), dir: "ltr" };
}

/** Numbers follow the words around them, always in the digits the rest of the game draws. */
export const numbersIn = (lang: Lang) =>
  spoken.has(lang) ? `${lang}-u-nu-latn` : featureMessageLanguage(lang);

/** A number with fixed decimals as the reader writes it: 7,3 in Portuguese and Spanish, 7.3 in English. */
export function fixedDecimals(value: number, digits: number, lang: Lang) {
  return value.toLocaleString(numbersIn(lang), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Puts values into a message: `fillMessage("{n} pontos", { n: 11 })`. */
export function fillMessage(message: string, values: Values) {
  return (chooseForms?.(message, values) ?? message).replace(/\{(\w+)\}/g, (slot, key: string) =>
    key in values ? String(values[key]) : slot,
  );
}
