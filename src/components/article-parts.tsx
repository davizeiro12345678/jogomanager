import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { featureMessages } from "@/i18n/feature-messages";
import { guideHome } from "@/i18n/guide-home-messages";
import { useT } from "@/i18n/context";

/** O caminho de volta, igual em toda página de leitura. */
export function ArticleHome() {
  const { home } = featureMessages(useT().lang, guideHome);
  return (
    <Link to="/" className="article-home">
      <span aria-hidden="true" className="inline-block rtl:-scale-x-100">
        ←
      </span>{" "}
      {home}
    </Link>
  );
}

/**
 * Tabela dos textos públicos. No celular cada linha vira um bloco com o nome da
 * coluna ao lado do valor, então nada rola para o lado.
 */
export function ArticleTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: readonly string[];
  /** A primeira célula de cada linha é o título dela. */
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <table className="article-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {head.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([title, ...cells], row) => (
          <tr key={row}>
            <th scope="row">{title}</th>
            {cells.map((cell, index) => (
              <td key={index} data-label={head[index + 1]}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Perguntas em linhas fechadas; `open` mostra as respostas de uma busca. */
export function ArticleQuestions({
  items,
  open = false,
}: {
  items: readonly { q: string; a: string }[];
  open?: boolean;
}) {
  return (
    <div>
      {items.map((item) => (
        <details key={item.q} open={open}>
          <summary>
            <h3>{item.q}</h3>
          </summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}
