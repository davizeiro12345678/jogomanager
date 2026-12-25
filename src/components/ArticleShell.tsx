import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ArticleHome, ArticleQuestions } from "@/components/article-parts";
import { CommunityInvite } from "@/components/CommunityInvite";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";

export interface GuideFaq {
  q: string;
  a: string;
}

export interface GuideTocItem {
  id: string;
  title: string;
}

/**
 * Layout comum das páginas de conteúdo (guias e artigos públicos):
 * título → resumo → índice → seções → perguntas → ações → links.
 */
export function ArticleShell({
  title,
  intro,
  path,
  readMinutes,
  level,
  updated,
  toc,
  faq,
  actions,
  children,
}: {
  title: string;
  intro: string;
  path: string;
  /** Tempo estimado de leitura em minutos. */
  readMinutes?: number;
  /** Nível recomendado do conteúdo. */
  level?: "Iniciante" | "Intermediário" | "Avançado";
  /** Data da última revisão, já formatada (ex.: "setembro de 2026"). */
  updated?: string;
  /** Índice com âncoras para as seções da página. */
  toc?: readonly GuideTocItem[];
  /** Perguntas frequentes específicas do guia. */
  faq?: readonly GuideFaq[];
  /** Route-specific calls to action for articles about a non-manager mode. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  const facts = [
    readMinutes && `${readMinutes} min de leitura`,
    level,
    updated && `Revisado em ${updated}`,
  ].filter(Boolean);

  return (
    <>
      <main className="article-page">
        <article className="article">
          <ArticleHome />
          <h1>{title}</h1>
          <p className="article-intro">{intro}</p>
          {facts.length > 0 && <p className="article-note">{facts.join(" · ")}</p>}
          {toc && toc.length > 0 && (
            <nav aria-label="Índice do guia">
              <details>
                <summary>Neste guia: {toc.length} partes</summary>
                <ol>
                  {toc.map((item, index) => (
                    <li key={item.id}>
                      <a href={`#${item.id}`}>
                        {index + 1}. {item.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            </nav>
          )}
          <div className="article-body">{children}</div>
          {faq && faq.length > 0 && (
            <section id="faq">
              <h2>Perguntas frequentes</h2>
              <ArticleQuestions items={faq} />
            </section>
          )}
          {actions ?? (
            <div className="article-actions">
              <Link to="/new" className={buttonVariants({ size: "lg" })}>
                Começar carreira
              </Link>
              <Link
                to="/partida-rapida"
                className={buttonVariants({ size: "lg", variant: "outline" })}
              >
                Jogar partida rápida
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
