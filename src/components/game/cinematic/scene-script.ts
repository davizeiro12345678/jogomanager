import { useEffect, useState } from "react";

import type { SceneWords } from "@/content/cutscene-types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { loadWithRetry } from "./cinematic-loading";

/** The words of the scenes in one language. The staging, the light and the
 * gestures keep following the original line: only what is read and heard changes. */
type SceneScript = Readonly<{
  locale: "pt" | "en" | "es";
  /** The words of a text, or the original when there is no translation. */
  say: (text: string | SceneWords | undefined, original: string) => string;
}>;

const ORIGINAL: SceneScript = { locale: "pt", say: (_, original) => original };
const PACKS = {
  en: () => import("@/i18n/scenes/en"),
  es: () => import("@/i18n/scenes/es"),
};
const ready: Partial<Record<keyof typeof PACKS, SceneScript>> = {};

export async function loadSceneScript(lang: Lang): Promise<SceneScript> {
  const locale = featureMessageLanguage(lang);
  if (locale === "pt") return ORIGINAL;
  const words = (await loadWithRetry(PACKS[locale])).default;
  return (ready[locale] ??= {
    locale,
    say: (text, original) => {
      if (!text) return original;
      const { id, values = {} } = typeof text === "string" ? { id: text } : text;
      return words[id] ? fillMessage(words[id], values) : original;
    },
  });
}

/** A scene holds the match, so a download that stalls cannot hold the scene. */
const PATIENCE_MS = 4_000;
const tooLong = () =>
  new Promise<SceneScript>((resolve) => setTimeout(() => resolve(ORIGINAL), PATIENCE_MS));

/** Null while the words are on their way. Without them the scene plays as written. */
export function useSceneScript(lang: Lang): SceneScript | null {
  const locale = featureMessageLanguage(lang);
  const [script, setScript] = useState<SceneScript | null>(null);
  const now = locale === "pt" ? ORIGINAL : ready[locale];
  useEffect(() => {
    if (now) return;
    let mounted = true;
    void Promise.race([loadSceneScript(lang), tooLong()])
      .catch(() => ORIGINAL)
      .then((loaded) => mounted && setScript(loaded));
    return () => {
      mounted = false;
    };
  }, [lang, now]);
  return now ?? script;
}
