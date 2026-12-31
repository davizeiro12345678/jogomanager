import { resolveLang } from "./locale-identifiers";
import { isRuntimeApprovedLocale, type RuntimeApprovedLang } from "./locale-runtime-manifest";

/**
 * Search engines and link previews keep the Portuguese page, whatever they ask
 * for: it is the version that is indexed. "Cubot" is a phone, not a robot.
 */
const CRAWLER =
  /(?<!cu)bot\b|crawl|spider|slurp|facebookexternalhit|embedly|google-inspectiontool|googleother|mediapartners/i;

const spoken = (asked: string | null | undefined): RuntimeApprovedLang | undefined => {
  const lang = resolveLang(asked ?? undefined);
  return lang && isRuntimeApprovedLocale(lang) ? lang : undefined;
};

/**
 * The first language in the list that the game speaks. A reader who asked only
 * for others gets English; one who asked for none gets Portuguese.
 */
export function pickLanguage(asked: readonly string[]): RuntimeApprovedLang {
  for (const one of asked) {
    const lang = spoken(one);
    if (lang) return lang;
  }
  return asked.length ? "en" : "pt-BR";
}

/** The choice saved on this device wins over what the browser asks for. */
export const readerLanguage = (
  saved: string | null,
  asked: readonly string[],
): RuntimeApprovedLang => spoken(saved) ?? pickLanguage(asked);

/** "en;q=0.8, pt-BR" → ["pt-BR", "en"]. */
function acceptedLanguages(header: string | null): string[] {
  return (header ?? "")
    .split(",")
    .map((entry) => {
      const [tag = "", ...rest] = entry.split(";");
      const quality = rest.find((part) => part.trim().startsWith("q="));
      return { tag: tag.trim(), q: quality ? Number(quality.trim().slice(2)) : 1 };
    })
    .filter(({ tag, q }) => tag && tag !== "*" && q > 0)
    .sort((a, b) => b.q - a.q)
    .map(({ tag }) => tag);
}

/** What the server can know before it renders: no cookie is read or written. */
export function requestLanguage(headers: Headers): RuntimeApprovedLang {
  if (CRAWLER.test(headers.get("user-agent") ?? "")) return "pt-BR";
  return pickLanguage(acceptedLanguages(headers.get("accept-language")));
}
