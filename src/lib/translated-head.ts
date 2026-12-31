import { currentAddress } from "./address-language";
import type { Head } from "./localized-head";
import { localizedAddress, localizedPageAt, type LocalizedPage } from "./localized-pages";
import {
  alternateLinks,
  articleLd,
  breadcrumbLd,
  canonical,
  gameLd,
  localeAlternates,
  type PageLanguage,
  seoMeta,
  SITE_NAME,
  websiteLd,
} from "./seo";

/** The head of a page that has at least one translation. */
export function headWithVersions(
  path: string,
  head: Head,
  versions: readonly LocalizedPage[],
  pages: readonly LocalizedPage[],
  address: string = currentAddress(),
): Head | Promise<Head> {
  // During a navigation the bar may still show the previous page, so take only
  // its language: links always keep it, except to a page that lacks it.
  const language = localizedPageAt(address, pages)?.language;
  const page = versions.find((version) => version.language === language);
  if (page) return translatedHead(head, page, versions, pages);
  return {
    ...head,
    meta: [...head.meta, ...localeAlternates("pt-BR", languagesOf(versions))],
    links: [...head.links, ...alternateLinks(path, versions)],
  };
}

const languagesOf = (versions: readonly LocalizedPage[]): PageLanguage[] => [
  "pt-BR",
  ...versions.map(({ language }) => language),
];

const tagKey = (tag: Record<string, string>) =>
  tag["name"] ?? tag["property"] ?? Object.keys(tag)[0];

async function translatedHead(
  head: Head,
  { path, language, address, updated }: LocalizedPage,
  versions: readonly LocalizedPage[],
  pages: readonly LocalizedPage[],
): Promise<Head> {
  const { LOCALIZED_HOME_NAME, LOCALIZED_METADATA } = await import("./localized-metadata");
  const text = LOCALIZED_METADATA[language][path];
  if (!text) throw new Error(`${address} is listed in localized-pages.ts without metadata`);
  const { title, description, headline, keywords } = text;
  const meta = seoMeta({
    title,
    description,
    ogTitle: text.ogTitle ?? title,
    ogDescription: text.ogDescription ?? description,
    path: address,
    type: headline ? "article" : "website",
    // The usual description of the cover is Portuguese; the brand reads the same everywhere.
    imageAlt: SITE_NAME,
    keywords,
    language,
    versions: languagesOf(versions),
  });
  const translated = new Set(meta.map(tagKey));
  const trail = text.trail.map((step) => ({
    name: step.name,
    path: localizedAddress(step.path, language, pages),
  }));
  return {
    // What the translation does not cover, such as the site verification, is not text.
    meta: [...meta, ...head.meta.filter((tag) => !translated.has(tagKey(tag)))],
    links: [
      ...canonical(address),
      ...head.links.filter(({ rel }) => rel !== "canonical"),
      ...alternateLinks(path, versions),
    ],
    // Rebuilt, never copied: a Portuguese FAQPage would describe questions this page
    // does not show. It comes back together with the translated questions.
    scripts: [
      ...(path === "/"
        ? [
            websiteLd({ language, description }),
            gameLd({ language, description, path: address, keywords }),
          ]
        : []),
      ...(headline
        ? [articleLd({ headline, description, path: address, language, dateModified: updated })]
        : []),
      ...(trail.length > 0
        ? [
            breadcrumbLd([
              {
                name: LOCALIZED_HOME_NAME[language],
                path: localizedAddress("/", language, pages),
              },
              ...trail,
            ]),
          ]
        : []),
    ],
  };
}
