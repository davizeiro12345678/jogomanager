import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { STORE_PACKS } from "@/game/store-catalog";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { productName } from "@/i18n/product-messages";
import { ProdutosGuide } from "./ProdutosGuide";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");
function guide(lang: Lang) {
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(ProdutosGuide),
    ),
  );
  return { text: plain(html), rows: [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map(([, r]) => r!) };
}
const rowsOf = (lang: Lang, name: string) =>
  guide(lang)
    .rows.filter((row) => row.startsWith('<th scope="row">'))
    .map(plain)
    .filter((row) => row.trim().startsWith(name));

describe("shopping guide", () => {
  it("lists what is inside each bundle, with the numbers of the catalogue", () => {
    for (const pack of STORE_PACKS) {
      const row = rowsOf("pt-BR", pack.name).join(" ");
      const said = pack.contents.join(" ");
      const count = (pattern: RegExp) => Number(pattern.exec(said)?.[1] ?? 0);
      for (const [label, n] of [
        ["Moedas", pack.coins],
        ["Relatórios de olheiro", count(/(\d+) relatórios?\b(?! do adv)/)],
        ["Semanas de treino turbinado", count(/(\d+) impulsos?/)],
        ["Relatórios do adversário", count(/(\d+) relatórios do adversário/)],
        ["Tratamentos de lesão", count(/(\d+) tratamentos/)],
      ] as const) {
        const written = `${label}: ${n.toLocaleString("pt-BR")}`;
        if (n) expect(row, pack.key).toContain(written);
        else expect(row, pack.key).not.toContain(`${label}:`);
      }
    }
  });

  it.each(["pt-BR", "en", "es"] as const)("has a row for every bundle in %s", (lang) => {
    const locale = lang === "pt-BR" ? "pt" : lang;
    for (const pack of STORE_PACKS)
      expect(rowsOf(lang, productName(pack.key, locale)), pack.key).not.toHaveLength(0);
    expect(guide(lang).text).not.toMatch(/\{\w+\}|undefined/);
  });

  it.each([
    ["pt-BR", ["Cobrança", "Moedas", "Relatórios de olheiro", "Até quando vale"]],
    ["en", ["Payment", "Coins", "Scout reports", "How long it lasts"]],
    ["es", ["Cobro", "Monedas", "Informes de ojeador", "Hasta cuándo vale"]],
  ] as const)("compares the pass with a single purchase in %s", (lang, criteria) => {
    for (const criterion of criteria)
      expect(
        rowsOf(lang, criterion).some((row) => !row.includes(":")),
        criterion,
      ).toBe(true);
  });

  it("does not promise what the game does not have", () => {
    // Nothing in the game reads the looks saved in the wallet, and buying
    // without an account is not offered on this page.
    expect(guide("pt-BR").text).not.toMatch(
      /todos os itens visuais|câmera|visitante|comemorações novas/i,
    );
  });
});
