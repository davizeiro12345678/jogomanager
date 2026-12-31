import type { ComponentProps } from "react";

import { LOCALIZED_PAGES, localizedVersions, type LocalizedPage } from "./localized-page-list";

export interface Head {
  meta: Record<string, string>[];
  links: ComponentProps<"link">[];
  scripts: { type: string; children: string }[];
}

/**
 * Head of a public page in the language of its address. The route hands over the
 * Portuguese head; a page without a translation gets that same object back, and
 * nobody downloads the rest of this work.
 */
export function localizedHead(
  path: string,
  head: Head,
  { address, pages = LOCALIZED_PAGES }: { address?: string; pages?: readonly LocalizedPage[] } = {},
): Head | Promise<Head> {
  const versions = localizedVersions(path, pages);
  if (versions.length === 0) return head;
  return import("./translated-head").then(({ headWithVersions }) =>
    headWithVersions(path, head, versions, pages, address),
  );
}
