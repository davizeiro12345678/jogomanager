import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "@tanstack/react-router";

import { I18nContext, type I18nValue } from "@/i18n/context";
import { reportSilent } from "@/lib/silent-errors";
import { readerLanguage } from "./language-choice";
import { prepareLanguage, translateLoaded } from "./language-loader";
import { LANGUAGE_KEY, showWaitingPage } from "./language-wait";
import type { Lang } from "./locale-identifiers";
import { isRuntimeApprovedLocale, type RuntimeApprovedLang } from "./locale-runtime-manifest";
import { languageDirection, pageLanguage } from "./page-language";

function detect(): RuntimeApprovedLang {
  const { languages, language } = window.navigator;
  const asked = languages?.length ? languages : language ? [language] : [];
  try {
    return readerLanguage(window.localStorage.getItem(LANGUAGE_KEY), asked);
  } catch (error) {
    reportSilent("storage.preference", error, {
      classification: "ignorable",
      feature: "i18n",
      phase: "read",
      dedupeKey: "i18n-storage-read",
    });
    return readerLanguage(null, asked);
  }
}

export function I18nProvider({
  initial = "pt-BR",
  children,
}: {
  /** The language the page arrived in; see `initialLanguage`. */
  initial?: RuntimeApprovedLang;
  children: ReactNode;
}) {
  const [lang, show] = useState(initial);
  const wanted = useRef(lang);
  const pathname = useLocation({ select: (location) => location.pathname });

  // The words are fetched first, so the page changes language in one step.
  const change = useCallback((next: RuntimeApprovedLang) => {
    wanted.current = next;
    void prepareLanguage(next).then(() => {
      if (wanted.current === next) startTransition(() => show(next));
    });
  }, []);

  useEffect(() => {
    const chosen = detect();
    if (chosen !== wanted.current) change(chosen);
  }, [change]);

  const setLang = useCallback(
    (next: Lang) => {
      if (!isRuntimeApprovedLocale(next)) return;
      change(next);
      try {
        window.localStorage.setItem(LANGUAGE_KEY, next);
      } catch (error) {
        reportSilent("storage.preference", error, {
          classification: "ignorable",
          feature: "i18n",
          phase: "write",
          dedupeKey: "i18n-storage-write",
        });
      }
    },
    [change],
  );

  const dir = languageDirection(lang);
  useEffect(() => {
    const page = pageLanguage(pathname, lang);
    document.documentElement.lang = page;
    document.documentElement.dir = languageDirection(page);
    if (lang === wanted.current) showWaitingPage();
  }, [lang, pathname]);

  const value = useMemo<I18nValue>(
    () => ({ lang, setLang, dir, t: (key: string) => translateLoaded(lang, key) }),
    [lang, setLang, dir],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
