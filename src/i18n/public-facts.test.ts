import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { countryRegulation } from "@/game/competition-regulations";
import { formatWage } from "@/game/economy";
import { ContatoPage } from "@/pages/contato";
import { TipsPage } from "@/pages/dicas-de-gestao";
import { GuidesPage } from "@/pages/guias";
import { TablesIndex } from "@/pages/tabelas.index";
import { I18nContext } from "./context";
import { consentMessages } from "./consent-messages";
import { guestCareerMessages } from "./guest-career-messages";
import type { Lang } from "./locale-catalog";
import { RUNTIME_APPROVED_LOCALES } from "./locale-runtime-manifest";
import { pageMessages, type PageMessages } from "./page-messages";
import { contactMessages } from "./pages/contact";
import glossary from "./pages/guide-glossario-do-futebol";
import questions from "./pages/guide-perguntas-frequentes";
import { homeDetailsMessages } from "./pages/home-details";
import { privacyMessages } from "./pages/privacy";
import "./pages/server";
import { profileMessages } from "./profile-messages";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
  getRouteApi: () => ({ useLoaderData: () => ({ leagues: [] }) }),
  useLocation: () => "",
}));

const LANGS = ["pt-BR", "en", "es"] as const satisfies readonly Lang[];
/** The server catalogue is registered above, so no language is a promise here. */
const read = <Words>(page: PageMessages<Words>, lang: Lang) => pageMessages(page, lang) as Words;
const draw = (Page: () => ReactNode, lang: Lang) =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key: string) => key, dir: "ltr" } },
      createElement(Page),
    ),
  );

describe("what the public pages say about the game", () => {
  it("promises no more languages than the reader can choose", () => {
    const sources = import.meta.glob<string>(["./pages/*.ts", "../content/*.ts"], {
      query: "?raw",
      import: "default",
      eager: true,
    });
    const claims = Object.values(sources).flatMap((text) =>
      [...text.matchAll(/(\d+) (?:idiomas|languages)/g)].map(([, count]) => Number(count)),
    );
    expect(claims.length).toBeGreaterThan(0);
    expect(Math.max(...claims)).toBeLessThanOrEqual(RUNTIME_APPROVED_LOCALES.length);
  });

  it("explains the tie-break of the league most readers play", () => {
    expect(countryRegulation("Brasil").tieBreakers[0]).toBe("wins");
    for (const lang of LANGS) {
      const text = read(glossary, lang)["terms.35.means"];
      expect(text).toMatch(/Bra[sz]il/);
      expect(text).not.toMatch(/primeiro critério|first tie-breaker|primer criterio/);
    }
  });

  it("measures the wage bill by the week, like the game", () => {
    expect(formatWage(10, "pt-BR")).toMatch(/\/sem$/);
    for (const lang of LANGS)
      expect(read(glossary, lang)["gestao.list.1"]).toMatch(/semanal|per week|por semana/);
  });

  it("names who measures the use of the site", () => {
    for (const lang of LANGS) {
      const text = read(privacyMessages, lang)
        .blocks.map(({ body }) => body)
        .join(" ");
      for (const service of ["PostHog", "Google Analytics", "Firebase"])
        expect(text).toContain(service);
    }
  });

  it("sends who fears for a career to the page that exports it", () => {
    for (const lang of LANGS) {
      const { title } = read(contactMessages, lang).channels[1]!;
      const section = draw(ContatoPage, lang).split(`<h2>${title}</h2>`)[1]!.split("</section>")[0];
      expect(section).toContain('href="/perfil"');
      expect(section).not.toContain('href="/editor"');
    }
  });

  it("names the buttons that keep a guest career", () => {
    for (const lang of LANGS) {
      const answer = read(questions, lang)["salvamento.5.a"];
      expect(answer).toContain(guestCareerMessages(lang).bring);
      expect(answer).toContain(profileMessages(lang).export);
      expect(JSON.stringify(read(contactMessages, lang))).toContain(consentMessages(lang).download);
    }
  });

  it("never sends who fears for a career to the editor, which does not save careers", () => {
    for (const lang of LANGS) {
      const answers = read(homeDetailsMessages, lang).faq.map(({ a }) => a);
      expect(answers.join(" ")).not.toMatch(/editor/i);
    }
  });

  it("tells what is kept, by whom, and does not promise a cookie that nobody writes", () => {
    for (const lang of LANGS) {
      const { blocks } = read(privacyMessages, lang);
      const text = blocks.map(({ body }) => body).join(" ");
      expect(text).toContain("Cloudflare");
      expect(text).toMatch(/dados de desempenho|performance data|datos de rendimiento/);
      expect(blocks.at(-1)!.body).not.toMatch(
        /Cookies mant|Cookies keep|cookies mantienen|apenas para manter/,
      );
    }
  });

  it("warns who reads another language that a guide is only in Portuguese", () => {
    for (const Page of [GuidesPage, TipsPage]) {
      expect(draw(Page, "en")).toContain(">For now, this guide is only in Portuguese.<");
      expect(draw(Page, "es")).toContain(">Por ahora, esta guía solo está en portugués.<");
      expect(draw(Page, "pt-BR")).not.toContain("este guia está só em português");
    }
  });

  it("offers the way back from the list of tables", () => {
    for (const lang of LANGS)
      expect(draw(TablesIndex, lang).indexOf('href="/"')).toBeGreaterThan(0);
  });
});
