import { useT } from "./context";
import type { Lang } from "./locale-catalog";

/** "Cubot" is a brand of phones, not a robot. */
const CRAWLER = /\b(?!cubot)[\w-]*bot\b|crawler|spider|inspectiontool/i;

export const isCrawler = (userAgent: string) => CRAWLER.test(userAgent);

/**
 * The language a reading page is shown in. Search engines browse in English, and each of
 * these pages has one address, in Portuguese: they keep the text the server sent, or the
 * article would be indexed in a language its title is not in.
 */
export function useGuideLang(): Lang {
  const { lang } = useT();
  return typeof navigator !== "undefined" && isCrawler(navigator.userAgent ?? "") ? "pt-BR" : lang;
}
