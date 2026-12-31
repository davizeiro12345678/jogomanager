import type { ReactNode } from "react";

import { GuideShell } from "@/components/GuideShell";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, featureMessages, wordsIn } from "@/i18n/feature-messages";
import { guideLanguage } from "@/i18n/guide-home-messages";
import shell from "@/i18n/guide-shell/pt";

export { Section } from "@/components/GuideShell";

export interface GuideFaq {
  q: string;
  a: string;
}

export interface GuideTocItem {
  id: string;
  title: string;
}

const LEVELS = { Iniciante: "beginner", Intermediário: "intermediate" } as const;

/**
 * The frame of a guide that so far exists only in Portuguese. A translated guide keeps its
 * words in a catalogue and uses GuideShell directly.
 */
export function ArticleShell({
  title,
  intro,
  updated,
  level,
  toc = [],
  faq = [],
  ...frame
}: {
  title: string;
  intro: string;
  path: string;
  /** Tempo estimado de leitura em minutos. */
  readMinutes: number;
  level: keyof typeof LEVELS;
  /** Data da última revisão, já formatada (ex.: "setembro de 2026"). */
  updated: string;
  toc?: readonly GuideTocItem[];
  faq?: readonly GuideFaq[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { lang } = useT();
  const words = {
    ...shell,
    title,
    intro,
    updated,
    ...Object.fromEntries(toc.map((item) => [`${item.id}.toc`, item.title])),
    ...Object.fromEntries(
      faq.flatMap(({ q, a }, index) => [
        [`faq.${index + 1}.q`, q],
        [`faq.${index + 1}.a`, a],
      ]),
    ),
  };
  return (
    <GuideShell
      words={words}
      level={LEVELS[level]}
      toc={toc.map((item) => item.id)}
      notice={
        featureMessageLanguage(lang) === "pt" ? null : (
          <p className="article-note" {...wordsIn(lang)}>
            {featureMessages(lang, guideLanguage).onlyPortuguese}
          </p>
        )
      }
      {...frame}
    />
  );
}
