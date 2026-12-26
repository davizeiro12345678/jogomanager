import { use } from "react";

import { useT } from "./context";
import { featureMessageLanguage } from "./feature-messages";
import type { Lang } from "./locale-catalog";
import type { RuntimeApprovedLang } from "./locale-runtime-manifest";
import { expectWords } from "./opening-page";

type Translated = "en" | "es";

/**
 * Everything one page says. Portuguese ships with the page; the other languages
 * are fetched only by who reads them, so they never weigh on the first load.
 * Use `featureMessages` for a handful of words.
 */
export interface PageMessages<Words> {
  readonly id: string;
  readonly pt: Words;
  readonly load: Readonly<Record<Translated, () => Promise<{ default: Words }>>>;
}

/** The words, or the promise of them. A language that fails to load reads Portuguese. */
const known = new Map<string, unknown>();

/** The server carries every language, so a page is never sent half written. */
export function registerPageMessages(id: string, language: Translated, words: unknown) {
  known.set(`${id}.${language}`, words);
}

export function pageMessages<Words>(
  { id, pt, load }: PageMessages<Words>,
  lang: Lang,
): Words | Promise<Words> {
  const language = featureMessageLanguage(lang);
  if (language === "pt") return pt;
  const key = `${id}.${language}`;
  if (!known.has(key)) {
    known.set(
      key,
      load[language]()
        .then(
          (module) => module.default,
          (error: unknown) => {
            void import("@/lib/silent-errors")
              .then(({ reportSilent }) =>
                reportSilent("i18n.translation", error, {
                  classification: "degradation",
                  feature: "page-messages",
                  phase: "load",
                  dedupeKey: `page-messages:${key}`,
                }),
              )
              .catch(() => undefined);
            return pt;
          },
        )
        .then((words) => {
          known.set(key, words);
          return words;
        }),
    );
  }
  return known.get(key) as Words | Promise<Words>;
}

/** Declares what a page says; see `opening-page` for the page that opens the visit. */
export function definePage<Words>(messages: PageMessages<Words>): PageMessages<Words> {
  expectWords(() =>
    pageMessages(messages, document.documentElement.dataset["uiLang"] as RuntimeApprovedLang),
  );
  return messages;
}

/** Waits inside the nearest Suspense boundary: the page that is on screen stays there. */
export function usePageMessages<Words>(messages: PageMessages<Words>): Words {
  const words = pageMessages(messages, useT().lang);
  return words instanceof Promise ? use(words) : words;
}
