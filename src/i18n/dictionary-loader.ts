import { reportSilent } from "@/lib/silent-errors";
import { hasDictionary } from "./feature-messages";
import type { Lang } from "./locale-identifiers";

/**
 * Each dictionary leaves the build as a static file named after its content:
 * it is no JavaScript, only who reads that language downloads it, and a page
 * never meets the words of another release.
 */
const FILES = import.meta.glob<string>("./dictionaries/*.words.json", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});

/** A slow network shows English after this; the words still arrive for the next screens. */
const PATIENCE_MS = 4000;

export interface DictionaryOptions {
  signal?: AbortSignal | undefined;
  /** Test seam; production reads the file of the language. */
  read?: (path: string, source: string, signal?: AbortSignal) => Promise<unknown>;
  patience?: number;
}

async function readFile(path: string, source: string, signal?: AbortSignal): Promise<unknown> {
  if (import.meta.env.SSR)
    return (await import("./dictionary-server")).readDictionaryFile(path, source);
  const response = await fetch(path, signal ? { signal } : undefined);
  if (!response.ok) throw new Error(`Dictionary ${path} answered ${response.status}.`);
  return response.json();
}

/** Never rejects: without its dictionary a language reads English, as before. */
export async function loadDictionary(
  lang: Lang,
  { signal, read = readFile, patience = PATIENCE_MS }: DictionaryOptions = {},
): Promise<void> {
  const source = `./dictionaries/${lang}.words.json`;
  const path = FILES[source];
  if (!path || hasDictionary(lang)) return;
  // The code that uses the words comes along with them: Spanish has no dictionary and skips both.
  const arriving = Promise.all([import("./dictionary"), read(path, source, signal)])
    .then(([{ isDictionary, registerDictionary }, words]) => {
      if (!isDictionary(words)) throw new Error(`Dictionary ${lang} has an invalid shape.`);
      registerDictionary(lang, words);
    })
    .catch((error: unknown) => {
      if (signal?.aborted) return;
      reportSilent("i18n.translation", error, {
        classification: "degradation",
        feature: "dictionary",
        phase: "load",
        dedupeKey: `dictionary:${lang}`,
      });
    });
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    arriving,
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, patience);
    }),
  ]);
  clearTimeout(timer);
}
