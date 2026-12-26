import { reportSilent } from "@/lib/silent-errors";
import { translateBootstrap } from "./bootstrap-messages";
import type { Lang } from "./locale-identifiers";
import { isLegacyPublishedLocale } from "./locale-runtime-manifest";

type Translator = (lang: Lang, key: string) => string;

let translator: Translator | undefined;
const loaded = new Map<Lang, Promise<void>>();
const ready = new Set<Lang>();

const reportFailure = (lang: Lang, error: unknown) =>
  reportSilent("i18n.translation", error, {
    classification: "degradation",
    feature: "translation-catalog",
    phase: "load",
    dedupeKey: `translation:${lang}`,
  });

async function load(lang: Lang) {
  try {
    const messages = await import("./messages");
    translator = messages.translateRuntime;
    try {
      const { loadLocalePack } = await import("./locale-pack-loader");
      messages.registerLanguagePack(lang, await loadLocalePack(lang));
    } catch (error) {
      // The strings published before the packs stay available without this one.
      reportFailure(lang, error);
      loaded.delete(lang);
    }
    ready.add(lang);
  } catch (error) {
    reportFailure(lang, error);
    loaded.delete(lang);
  }
}

/** Portuguese and English travel with the page; it never rejects. */
export function prepareLanguage(lang: Lang): Promise<void> {
  if (!isLegacyPublishedLocale(lang)) return Promise.resolve();
  let pending = loaded.get(lang);
  if (!pending) {
    pending = load(lang);
    loaded.set(lang, pending);
  }
  return pending;
}

/** Until the pack of a language arrives its reader sees English. */
export const translateLoaded: Translator = (lang, key) =>
  (ready.has(lang) && translator ? translator : translateBootstrap)(lang, key);
