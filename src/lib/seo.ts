import type { AddressLanguage, LocalizedPage } from "./localized-pages";

export const SITE_URL = "https://jogomanager.com";
export const SITE_NAME = "Pro Football Manager 3D";
/** Names people type to find the site; WebSite.alternateName feeds Google's site name. */
export const SITE_ALTERNATE_NAMES = ["jogomanager", "JogoManager", "jogomanager.com", "PFM 3D"];
export const SITE_TITLE = "Jogo de Técnico de Futebol Grátis em 3D | jogomanager";
export const SITE_DESCRIPTION =
  "jogomanager é um jogo grátis de futebol em que você é o técnico: monte o elenco, defina a tática e veja a partida em 3D no celular ou PC, sem instalar.";
export const OG_IMAGE = `${SITE_URL}/og-cover.jpg`;
export const SITE_KEYWORDS = [
  "manager de futebol",
  "jogo de futebol 3D",
  "simulação de futebol",
  "gestão de clubes",
  "táticas de futebol",
  "mercado de transferências",
  "jogo no navegador",
];
/** Home targets the brand and what Brazilians type; other languages have their own pages. */
export const HOME_KEYWORDS = [
  "jogomanager",
  "jogo manager",
  "jogo de técnico de futebol",
  "jogo de técnico de futebol grátis",
  "jogo grátis de futebol",
  "jogo de futebol grátis online",
  "jogo de manager de futebol",
  "manager de futebol online",
  "jogo de treinador de futebol",
  "simulador de técnico de futebol",
  "jogo de gerenciar time de futebol",
  "jogo de futebol no navegador",
  "jogo de futebol para celular",
  "jogo de futebol offline",
  "jogo de futebol 3D",
  "brasfoot online",
  "alternativa ao football manager",
  "football manager grátis",
  "carreira de técnico",
  "modo carreira futebol",
  "Brasileirão",
];
const IMAGE_ALT = "jogomanager — escudo 3D e o slogan Da várzea à final, cada decisão é sua";

type Meta = Record<string, string>;

/** Portuguese keeps the original addresses; only the others carry a prefix. */
export type PageLanguage = "pt-BR" | AddressLanguage;
const OG_LOCALES: Record<PageLanguage, string> = { "pt-BR": "pt_BR", en: "en_GB", es: "es_ES" };

interface SeoInput {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  ogTitle?: string;
  ogDescription?: string;
  image?: string;
  imageAlt?: string;
  keywords?: readonly string[];
  language?: PageLanguage;
  /** Every language the page has, its own included. */
  versions?: readonly PageLanguage[];
}

/** Page identities exclude tracking parameters and fragments. */
function pageUrl(path: string) {
  const url = new URL(path.startsWith("/") ? path : `/${path}`, SITE_URL);
  return `${SITE_URL}${url.pathname}`;
}

/** A title cannot close an inline script when rendered as JSON-LD. */
function structuredData(value: Record<string, unknown>) {
  return { type: "application/ld+json", children: JSON.stringify(value).replace(/</g, "\\u003c") };
}

/** The router keeps one tag per name, so each language needs its own to reach the page. */
export function localeAlternates(
  language: PageLanguage,
  versions: readonly PageLanguage[],
): Meta[] {
  return versions
    .filter((other) => other !== language)
    .map((other) => ({
      name: `og:locale:alternate:${other}`,
      property: "og:locale:alternate",
      content: OG_LOCALES[other],
    }));
}

export function seoMeta(input: SeoInput): Meta[] {
  const url = pageUrl(input.path);
  const language = input.language ?? "pt-BR";
  const image = input.image ?? OG_IMAGE;
  const imageAlt = input.imageAlt ?? IMAGE_ALT;
  return [
    { title: input.title },
    { name: "description", content: input.description },
    { name: "keywords", content: (input.keywords ?? SITE_KEYWORDS).join(", ") },
    { property: "og:title", content: input.ogTitle ?? input.title },
    { property: "og:description", content: input.ogDescription ?? input.description },
    { property: "og:type", content: input.type ?? "website" },
    { property: "og:url", content: url },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:image", content: image },
    { property: "og:image:alt", content: imageAlt },
    ...(image === OG_IMAGE
      ? [
          { property: "og:image:type", content: "image/jpeg" },
          { property: "og:image:width", content: "1200" },
          { property: "og:image:height", content: "640" },
        ]
      : []),
    { property: "og:locale", content: OG_LOCALES[language] },
    ...localeAlternates(language, input.versions ?? []),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: input.ogTitle ?? input.title },
    { name: "twitter:description", content: input.ogDescription ?? input.description },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: imageAlt },
  ];
}

export function canonical(path: string) {
  return [{ rel: "canonical", href: pageUrl(path) }];
}

/** Every version lists the whole group, itself included: one-way links are ignored. */
export function alternateLinks(path: string, versions: readonly LocalizedPage[]) {
  const group = [
    { language: "pt-BR", address: path },
    ...versions,
    { language: "x-default", address: path },
  ];
  return group.map(({ language, address }) => ({
    rel: "alternate",
    hrefLang: language,
    href: pageUrl(address),
  }));
}

export const noindexMeta: Meta[] = [{ name: "robots", content: "noindex, follow" }];

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return structuredData({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: pageUrl(it.path),
    })),
  });
}

export function articleLd(opts: {
  headline: string;
  description: string;
  path: string;
  /** Publication and revision dates must come from actual editorial history. */
  datePublished?: string;
  dateModified?: string;
  language?: PageLanguage;
}) {
  return structuredData({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.headline,
    url: pageUrl(opts.path),
    description: opts.description,
    inLanguage: opts.language ?? "pt-BR",
    ...(opts.datePublished ? { datePublished: opts.datePublished } : {}),
    ...(opts.dateModified ? { dateModified: opts.dateModified } : {}),
    image: OG_IMAGE,
    mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl(opts.path) },
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
    },
  });
}

interface SiteLdInput {
  language?: PageLanguage;
  description?: string;
}

/** One site in every language, so its identity and address stay those of the domain root. */
export function websiteLd({
  language = "pt-BR",
  description = SITE_DESCRIPTION,
}: SiteLdInput = {}) {
  return structuredData({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        url: SITE_URL,
        description,
        inLanguage: language,
        publisher: { "@id": `${SITE_URL}/#organization` },
        mainEntity: { "@id": `${SITE_URL}/#game` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
      },
    ],
  });
}

export function gameLd({
  language = "pt-BR",
  description = SITE_DESCRIPTION,
  path,
  keywords = HOME_KEYWORDS,
}: SiteLdInput & { path?: string; keywords?: readonly string[] } = {}) {
  // VideoGame also inherits SoftwareApplication, whose Google rich result
  // requires a real rating or review. Describe the game without claiming it.
  return structuredData({
    "@context": "https://schema.org",
    "@type": "Game",
    "@id": `${SITE_URL}/#game`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    description,
    url: path ? pageUrl(path) : SITE_URL,
    image: OG_IMAGE,
    inLanguage: language,
    genre: ["Sports", "Simulation", "Management"],
    gamePlatform: ["Web browser", "Android", "iOS", "Windows", "macOS"],
    playMode: ["SinglePlayer", "MultiPlayer"],
    keywords: keywords.join(", "),
    isAccessibleForFree: true,
    publisher: { "@id": `${SITE_URL}/#organization` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "BRL",
      availability: "https://schema.org/InStock",
    },
  });
}
