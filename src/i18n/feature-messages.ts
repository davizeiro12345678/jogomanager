import type { Lang } from "./locale-catalog";

export type FeatureMessages<K extends string> = Readonly<
  Record<"pt" | "en" | "es", Readonly<Record<K, string>>>
>;

export function featureMessageLanguage(lang: Lang): "pt" | "en" | "es" {
  return lang.startsWith("pt") ? "pt" : lang === "es" ? "es" : "en";
}

/** Feature-local catalogs follow the existing English fallback without loading global packs. */
export function featureMessages<K extends string>(
  lang: Lang,
  messages: FeatureMessages<K>,
): Readonly<Record<K, string>> {
  return messages[featureMessageLanguage(lang)];
}

/** A number with fixed decimals as the reader writes it: 7,3 in Portuguese and Spanish, 7.3 in English. */
export function fixedDecimals(value: number, digits: number, lang: Lang) {
  return value.toLocaleString(featureMessageLanguage(lang), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Puts values into a message: `fillMessage("{n} pontos", { n: 11 })`. */
export function fillMessage(message: string, values: Readonly<Record<string, string | number>>) {
  return message.replace(/\{(\w+)\}/g, (slot, key: string) =>
    key in values ? String(values[key]) : slot,
  );
}
