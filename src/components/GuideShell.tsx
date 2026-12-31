import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ArticleHome, ArticleQuestions } from "@/components/article-parts";
import { CommunityInvite } from "@/components/CommunityInvite";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";
import { fillMessage } from "@/i18n/feature-messages";
import type shell from "@/i18n/guide-shell/pt";
import { guideQuestions, type GuideWords } from "@/i18n/guide-words";

type ShellWords = GuideWords<keyof typeof shell | "title" | "intro" | "updated">;

/**
 * Layout comum dos guias: título → resumo → índice → seções → perguntas → ações → links.
 * Os textos vêm do catálogo da página, que já traz os da moldura (src/i18n/guide-shell).
 */
export function GuideShell({
  words,
  path,
  readMinutes,
  level,
  toc = [],
  actions,
  notice,
  children,
}: {
  /** `title`, `intro` e `updated` da página, `<seção>.toc` do índice e `faq.1.q`, `faq.1.a`… */
  words: ShellWords;
  path: string;
  /** Tempo estimado de leitura em minutos. */
  readMinutes: number;
  /** Nível recomendado do conteúdo. */
  level: "beginner" | "intermediate";
  /** Seções do índice: a âncora de cada uma. */
  toc?: readonly string[];
  /** Route-specific calls to action for articles about a non-manager mode. */
  actions?: ReactNode;
  /** Said right under the title, for example the language the guide is written in. */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const said: GuideWords = words;
  const questions = guideQuestions(words, "faq");
  const facts = [
    fillMessage(words["shell.readTime"], { n: readMinutes }),
    words[`shell.${level}`],
    fillMessage(words["shell.revised"], { date: words.updated }),
  ];

  return (
    <>
      <main className="article-page">
        <article className="article">
          <ArticleHome />
          <h1>{words.title}</h1>
          {notice}
          <p className="article-intro">{words.intro}</p>
          <p className="article-note">{facts.join(" · ")}</p>
          {toc.length > 0 && (
            <nav aria-label={words["shell.contents"]}>
              <details>
                <summary>{fillMessage(words["shell.parts"], { n: toc.length })}</summary>
                <ol>
                  {toc.map((id, index) => (
                    <li key={id}>
                      <a href={`#${id}`}>
                        {index + 1}. {said[`${id}.toc`]}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            </nav>
          )}
          <div className="article-body">{children}</div>
          {questions.length > 0 && (
            <section id="faq">
              <h2>{words["shell.questions"]}</h2>
              <ArticleQuestions items={questions} />
            </section>
          )}
          {actions ?? (
            <div className="article-actions">
              <Link to="/new" className={buttonVariants({ size: "lg" })}>
                {words["shell.start"]}
              </Link>
              <Link
                to="/partida-rapida"
                className={buttonVariants({ size: "lg", variant: "outline" })}
              >
                {words["shell.quickMatch"]}
              </Link>
            </div>
          )}
        </article>
        <CommunityInvite compact />
        <PublicLinks exclude={path} />
      </main>
      <StickyPlayCta />
    </>
  );
}

/** Bloco de seção com título e conteúdo. */
export function Section({
  title,
  id,
  level = 2,
  children,
}: {
  title: string;
  id?: string;
  level?: 2 | 3 | 4 | 5;
  children: ReactNode;
}) {
  const Heading = `h${level}` as "h2" | "h3" | "h4" | "h5";
  return (
    <section id={id}>
      <Heading>{title}</Heading>
      {children}
    </section>
  );
}
