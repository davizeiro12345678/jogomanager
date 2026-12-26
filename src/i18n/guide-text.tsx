import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { ArticleTable } from "@/components/article-parts";
import { numbered, type GuideWords } from "./guide-words";

const MARKS = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;

/**
 * A sentence with `**strong**` words and `[links](/page)` inside it. The sentence stays whole
 * in the catalogue, so each language puts the link where its own word order asks.
 */
export function GuideText({ children }: { children: string }) {
  const nodes: ReactNode[] = [];
  let from = 0;
  for (const { 0: mark, 1: strong, 2: label, 3: to, index } of children.matchAll(MARKS)) {
    if (index > from) nodes.push(children.slice(from, index));
    nodes.push(
      strong ? (
        <strong key={index}>{strong}</strong>
      ) : (
        <GuideLink key={index} to={to!}>
          {label}
        </GuideLink>
      ),
    );
    from = index + mark.length;
  }
  if (from < children.length) nodes.push(children.slice(from));
  return nodes;
}

function GuideLink({ to, children }: { to: string; children: ReactNode }) {
  if (to.startsWith("/")) return <Link to={to}>{children}</Link>;
  return (
    <a href={to} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** The paragraphs `of.1`, `of.2`… of a section, or the items of a list. */
export function GuideProse({
  words,
  of,
  as: Tag = "p",
}: {
  words: GuideWords;
  of: string;
  as?: "p" | "li";
}) {
  return numbered(words, of).map((text, index) => (
    <Tag key={index}>
      <GuideText>{text}</GuideText>
    </Tag>
  ));
}

/** The table `of.caption`, `of.head.1`… with the rows `of.1.1`, `of.1.2`…, `of.2.1`… */
export function GuideTable({ words, of }: { words: GuideWords; of: string }) {
  const rows: string[][] = [];
  for (let row = numbered(words, `${of}.1`); row.length > 0;) {
    rows.push(row);
    row = numbered(words, `${of}.${rows.length + 1}`);
  }
  return (
    <ArticleTable
      caption={words[`${of}.caption`]!}
      head={numbered(words, `${of}.head`)}
      rows={rows}
    />
  );
}
