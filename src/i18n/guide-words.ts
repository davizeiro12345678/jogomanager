import { use, useEffect, useState, useSyncExternalStore } from "react";

import { reportSilent } from "@/lib/silent-errors";
import { featureMessageLanguage, featureMessages, type FeatureMessages } from "./feature-messages";
import { useGuideLang } from "./guide-lang";

export type GuideWords<K extends string = string> = Readonly<Record<K, string>>;

type Locale = ReturnType<typeof featureMessageLanguage>;
type Deferred = Exclude<Locale, "pt">;

/**
 * Everything a reading page says. Portuguese is part of the page, so the server sends the
 * whole article; English and Spanish are downloaded only by who reads in them.
 */
export interface Guide<K extends string = string> {
  /** The name of its folder. */
  readonly id: string;
  readonly pt: GuideWords<K>;
  readonly load: Readonly<Record<Deferred, () => Promise<{ default: GuideWords<K> }>>>;
}

interface Arrivals {
  /** The original stands in for a language that has not arrived. */
  messages: FeatureMessages<string>;
  readonly attempts: Map<Deferred, Promise<void>>;
}

const guides = new Map<string, Arrivals>();
const readers = new Set<() => void>();

function arrivals({ id, pt }: Guide): Arrivals {
  let known = guides.get(id);
  if (!known) guides.set(id, (known = { messages: { pt, en: pt, es: pt }, attempts: new Map() }));
  return known;
}

/** What has arrived so far, in the shape that `featureMessages` reads. */
export const guideMessages = <K extends string>(guide: Guide<K>) =>
  arrivals(guide).messages as FeatureMessages<K>;

export const hasGuideWords = (guide: Guide, locale: Locale) =>
  locale === "pt" || guideMessages(guide)[locale] !== guide.pt;

/** Settles even without the words: the reader then keeps the original. */
export function loadGuideWords(guide: Guide, locale: Locale, again = false): Promise<void> {
  if (locale === "pt" || hasGuideWords(guide, locale)) return Promise.resolve();
  const known = arrivals(guide);
  const first = known.attempts.get(locale);
  if (first && !again) return first;
  const attempt = guide.load[locale]()
    .then((words) => {
      known.messages = { ...known.messages, [locale]: words.default };
      for (const reader of readers) reader();
    })
    .catch((error: unknown) =>
      reportSilent("i18n.translation", error, {
        classification: "degradation",
        feature: "guide-words",
        phase: "load",
        dedupeKey: `${guide.id}:${locale}`,
      }),
    );
  if (!first) known.attempts.set(locale, attempt);
  return attempt;
}

function subscribe(reader: () => void) {
  readers.add(reader);
  return () => void readers.delete(reader);
}

/** The words of a page in the language of the reader. */
export function useGuide<K extends string>(guide: Guide<K>): GuideWords<K> {
  const lang = useGuideLang();
  const locale = featureMessageLanguage(lang);
  // A page waits for the language it opens in instead of flashing Portuguese. One that is
  // already being read keeps its text until the words arrive, and then changes in place.
  const [opened] = useState(locale);
  if (opened === locale && !hasGuideWords(guide, locale)) use(loadGuideWords(guide, locale));
  const read = () => guideMessages(guide);
  const messages = useSyncExternalStore(subscribe, read, read);
  useEffect(() => {
    // Also a second try, behind the text, for a page that opened without its words.
    if (!hasGuideWords(guide, locale)) void loadGuideWords(guide, locale, true);
  }, [guide, locale]);
  return featureMessages(lang, messages);
}

/** The texts `of.1`, `of.2`… in order. With a part, `of.1.q`, `of.2.q`… */
export function numbered(words: GuideWords, of: string, part = ""): string[] {
  const texts: string[] = [];
  for (let n = 1; ; n++) {
    const text = words[`${of}.${n}${part && `.${part}`}`];
    if (text === undefined) return texts;
    texts.push(text);
  }
}

export interface GuideQuestion {
  q: string;
  a: string;
}

/** The questions `of.1.q` with the answers `of.1.a`. */
export function guideQuestions(words: GuideWords, of: string): GuideQuestion[] {
  const answers = numbered(words, of, "a");
  return numbered(words, of, "q").map((q, index) => ({ q, a: answers[index]! }));
}
