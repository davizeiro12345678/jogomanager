import type { LocationRewrite } from "@tanstack/react-router";

import { LOCALIZED_PAGES, type LocalizedPage } from "./localized-page-list";

export * from "./localized-page-list";

const trimmed = (pathname: string) => pathname.replace(/\/+$/, "") || "/";

/** Finds a page by the address in the bar; a trailing slash still counts. */
export function localizedPageAt(
  pathname: string,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): LocalizedPage | undefined {
  const address = trimmed(pathname);
  return pages.find((page) => page.address === address);
}

/** A listed address becomes its Portuguese route path; anything else is returned as is. */
export function internalPath(
  pathname: string,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): string {
  return localizedPageAt(pathname, pages)?.path ?? pathname;
}

/** Address of a page in a language, or the Portuguese one when it has no such version. */
export function localizedAddress(
  path: string,
  language: string,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): string {
  return pages.find((page) => page.path === path && page.language === language)?.address ?? path;
}

/**
 * Keeps one route tree: the router matches the Portuguese path while the bar
 * and the links keep the prefixed address. An empty list returns undefined so
 * the router stays on its path without rewriting.
 */
export function addressRewrite(
  currentAddress: () => string,
  pages: readonly LocalizedPage[] = LOCALIZED_PAGES,
): LocationRewrite | undefined {
  if (pages.length === 0) return undefined;
  const moved = (url: URL, pathname: string) => {
    // The router still reads the URL it passed in, so never change that one.
    const next = new URL(url);
    next.pathname = pathname;
    return next;
  };
  return {
    input: ({ url }) => {
      const page = localizedPageAt(url.pathname, pages);
      return page && moved(url, page.path);
    },
    output: ({ url }) => {
      // Read per call: the router outlives the address it was created on.
      const language = localizedPageAt(currentAddress(), pages)?.language;
      if (!language) return undefined;
      const path = trimmed(url.pathname);
      const address = localizedAddress(path, language, pages);
      return address === path ? undefined : moved(url, address);
    },
  };
}
