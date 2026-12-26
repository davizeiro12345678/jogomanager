/**
 * Single switch for the English and Spanish addresses. A page enters this list
 * only once its whole body is translated and reviewed; until then its prefixed
 * address does not exist, stays out of the sitemap and changes nothing for anyone.
 * Before the first entry, give `addressRewrite` of localized-pages to the router: until
 * then nobody downloads it.
 * Startup bundle: keep this file free of the inventory and of any copy.
 */
export type AddressLanguage = "en" | "es";

export type LocalizedPage = {
  /** Portuguese address, which is also the route path. */
  readonly path: string;
  readonly language: AddressLanguage;
  /** Public address: language prefix, lowercase, no trailing slash. */
  readonly address: string;
  /** YYYY-MM-DD of the last change to this translation. */
  readonly updated: string;
};

export const LOCALIZED_PAGES: readonly LocalizedPage[] = [];

/** English and Spanish versions of a Portuguese path. */
export function localizedVersions(
  path: string,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): readonly LocalizedPage[] {
  return pages.filter((page) => page.path === path);
}
