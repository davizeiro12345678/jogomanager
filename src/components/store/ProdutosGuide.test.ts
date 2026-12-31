import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreCatalogProduct } from "@/hooks/useStoreCatalog";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { ProdutosGuide } from "./ProdutosGuide";

const shop = vi.hoisted(() => ({ products: undefined as unknown }));
vi.mock("@/hooks/useStoreCatalog", async (load) => ({
  ...(await load<typeof import("@/hooks/useStoreCatalog")>()),
  useStoreCatalog: () => ({ data: shop.products }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));

const product = (
  key: string,
  kind: string,
  price_cents: number,
  contents: Record<string, unknown>,
): StoreCatalogProduct => ({
  key,
  name: `Loja ${key}`,
  description: "",
  price_cents,
  currency: "brl",
  coins: 0,
  kind,
  sale_percent_off: null,
  sale_starts_at: null,
  sale_ends_at: null,
  contents: { coins: 0, scoutReports: 0, trainingBoosts: 0, themes: [], ...contents },
});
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
  return {
    text: plain(html),
    rows: [...html.matchAll(/<tr>(<th scope="row">.*?)<\/tr>/g)].map(([, row]) =>
      plain(row!).trim(),
    ),
  };
}

beforeEach(() => {
  shop.products = [
    product("coins_starter", "coins", 490, { coins: 200 }),
    product("training_pack", "training", 1490, { trainingBoosts: 1 }),
    product("season_pass", "pass", 2490, {}),
    product("coins_large", "coins", 5990, { coins: 4000 }),
    product("season_pass_annual", "pass", 24900, {}),
  ];
});

describe("shopping guide", () => {
  it("lists what the shop really delivers, not a list written by hand", () => {
    const { rows } = guide("pt-BR");
    const row = (key: string) => rows.filter((r) => r.startsWith(`Loja ${key} `)).join(" ");
    expect(row("coins_starter")).toContain("Moedas: 200");
    expect(row("coins_starter")).not.toContain("olheiro");
    expect(row("training_pack")).toContain("Semanas de treino turbinado: 1");
    expect(row("season_pass")).toMatch(/24,90 por mês.*Moedas por semana: 300/);
    expect(row("season_pass_annual")).toMatch(/249,00 por ano.*2 meses grátis/);
    // 4,000 coins for R$ 59.90.
    expect(row("coins_large")).toContain("4.000 67");
  });

  it("uses the price of a running sale", () => {
    shop.products = [
      { ...product("coins_starter", "coins", 1000, { coins: 200 }), sale_percent_off: 20 },
    ];
    expect(guide("pt-BR").rows.join(" ")).toContain("8,00");
  });

  it("names one price for the pass, also while it is on sale", () => {
    shop.products = [{ ...product("season_pass", "pass", 2490, {}), sale_percent_off: 50 }];
    const { text } = guide("pt-BR");
    expect(text).toContain("O passe custa R$ 12,45 por mês");
    expect(text).not.toContain("24,90");
  });

  it("praises the largest coin bundle only while it really pays the most", () => {
    const praise = "O maior é o que dá mais moedas por real";
    expect(guide("pt-BR").text).toContain(praise);
    shop.products = [
      ...(shop.products as StoreCatalogProduct[]),
      product("coins_medium", "coins", 990, { coins: 1500 }),
    ];
    expect(guide("pt-BR").text).not.toContain(praise);
  });

  it.each([undefined, []])("writes no number before the shop answers (%s)", (products) => {
    shop.products = products;
    const { text, rows } = guide("pt-BR");
    expect(text).toContain("Quanto vale cada moeda");
    expect(text).not.toContain("O que vem em cada pacote");
    // Only the comparison between the pass and a single purchase is left.
    expect(rows).toHaveLength(4);
  });

  it.each([
    ["pt-BR", ["Cobrança", "Moedas", "Relatórios de olheiro", "Até quando vale"]],
    ["en", ["Payment", "Coins", "Scout reports", "How long it lasts"]],
    ["es", ["Cobro", "Monedas", "Informes de ojeador", "Hasta cuándo vale"]],
  ] as const)("compares the pass with a single purchase in %s", (lang, criteria) => {
    const { text, rows } = guide(lang);
    for (const criterion of criteria)
      expect(
        rows.some((row) => row.startsWith(criterion)),
        criterion,
      ).toBe(true);
    expect(text).not.toMatch(/\{\w+\}|undefined/);
  });

  it.each(["pt-BR", "en", "es"] as const)("offers nothing the game does not have in %s", (lang) => {
    // Nothing in the game reads the looks saved in the wallet, and buying
    // without an account is not offered on this page.
    expect(guide(lang).text).not.toMatch(
      /visua|câmera|visitante|comemora|celebra|\b(themes?|temas?|stadium|est[aá]dio)\b/i,
    );
  });
});
