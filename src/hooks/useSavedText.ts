import { useEffect, useState } from "react";

import { useT } from "@/i18n/context";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { portugueseCommentary, savedTextReader } from "@/i18n/saved-text";

type Reader = ReturnType<typeof savedTextReader>;

const PACKS = {
  en: () => import("@/i18n/saved/en"),
  es: () => import("@/i18n/saved/es"),
};
const ready: Partial<Record<keyof typeof PACKS, Reader>> = {};
/** Portuguese is what the game writes, and what is left without the words. */
const asWritten: Reader = () => null;

/** Reads the sentences of the game. Undefined while the words are on their way. */
export function useSavedText(): Reader | undefined {
  const locale = featureMessageLanguage(useT().lang);
  const [failed, setFailed] = useState<string>();
  const [, arrived] = useState(0);
  const read =
    locale === "pt" || failed === locale ? asWritten : (ready[locale] as Reader | undefined);
  useEffect(() => {
    if (locale === "pt" || ready[locale]) return;
    let mounted = true;
    void PACKS[locale]()
      .then((pack) => {
        ready[locale] ??= savedTextReader(pack.default, locale === "en");
        if (mounted) arrived((count) => count + 1);
      })
      .catch(() => mounted && setFailed(locale));
    return () => {
      mounted = false;
    };
  }, [locale]);
  return read;
}

/**
 * The commentary in the language of the player, or null: languages other than
 * Portuguese, English and Spanish have a short label for each kind of moment.
 */
export function useCommentary(): (sentence: string) => string | null {
  const { lang } = useT();
  const read = useSavedText();
  if (lang.startsWith("pt")) return portugueseCommentary;
  return (sentence) => (/^(en|es)/.test(lang) ? (read?.(sentence) ?? null) : null);
}
