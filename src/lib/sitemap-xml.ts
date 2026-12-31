import { LOCALIZED_PAGES, localizedVersions, type LocalizedPage } from "./localized-pages";
import { PUBLIC_PAGE_INVENTORY, type PublicPageInventoryEntry } from "./public-page-inventory";

/** One entry per public address; translated pages list every version of themselves. */
export function sitemapXml(
  baseUrl: string,
  inventory: readonly PublicPageInventoryEntry[] = PUBLIC_PAGE_INVENTORY,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): string {
  let translated = false;
  const urls = inventory.flatMap((entry) => {
    const versions = localizedVersions(entry.path, pages);
    if (versions.length > 0) translated = true;
    // Search engines ignore one-way links, so the whole group repeats the same list.
    const group =
      versions.length > 0
        ? [
            { language: "pt-BR", address: entry.path },
            ...versions,
            // The Portuguese address is the one that picks a language for the visitor.
            { language: "x-default", address: entry.path },
          ]
        : [];
    const alternates = group.map(
      ({ language, address }) =>
        `    <xhtml:link rel="alternate" hreflang="${language}" href="${baseUrl}${address}"/>`,
    );
    return [{ address: entry.path, updated: entry.updated }, ...versions].map(
      ({ address, updated }) =>
        [
          `  <url>`,
          `    <loc>${baseUrl}${address}</loc>`,
          updated ? `    <lastmod>${updated}</lastmod>` : null,
          entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : null,
          entry.priority ? `    <priority>${entry.priority}</priority>` : null,
          ...alternates,
          `  </url>`,
        ]
          .filter(Boolean)
          .join("\n"),
    );
  });
  const xhtml = translated ? ` xmlns:xhtml="http://www.w3.org/1999/xhtml"` : "";
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtml}>`,
    ...urls,
    `</urlset>`,
  ].join("\n");
}
