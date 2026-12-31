import { useState, type ReactNode } from "react";

import { ArticleHome } from "@/components/article-parts";
import { PublicLinks } from "@/components/PublicLinks";
import { SiteFooter } from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { usePageMessages, type PageMessages } from "@/i18n/page-messages";
import { richText } from "@/i18n/rich-text";

export interface LegalWords {
  title: string;
  /** Empty in Portuguese, the version that applies. */
  translation: string;
  original: string;
  back: string;
  intro: string;
  updated: string;
  blocks: { title: string; body: string }[];
}

/** A legal page. Whoever reads a translation is told so, with the original one tap away. */
export function LegalArticle({
  messages,
  updated,
  path,
  children,
}: {
  messages: PageMessages<LegalWords>;
  /** ISO date of the last review. */
  updated: string;
  path: string;
  children?: ReactNode;
}) {
  const translated = usePageMessages(messages);
  const [original, setOriginal] = useState(false);
  const words = original ? messages.pt : translated;
  const language = original ? ({ lang: "pt-BR", dir: "ltr" } as const) : {};
  return (
    <main className="article-page">
      <article className="article">
        <ArticleHome />
        <h1 {...language}>{words.title}</h1>
        {translated.translation ? (
          <div className="article-note">
            <p>{translated.translation}</p>
            <Button variant="outline" onClick={() => setOriginal(!original)}>
              {original ? translated.back : translated.original}
            </Button>
          </div>
        ) : null}
        <p className="article-intro" {...language}>
          {words.intro}
        </p>
        <p className="article-note" {...language}>
          {richText(words.updated, { time: (date) => <time dateTime={updated}>{date}</time> })}
        </p>
        {children}
        {words.blocks.map((block) => (
          <section key={block.title} {...language}>
            <h2>{block.title}</h2>
            <p>{block.body}</p>
          </section>
        ))}
      </article>
      <PublicLinks exclude={path} />
      <SiteFooter path={path} />
    </main>
  );
}
