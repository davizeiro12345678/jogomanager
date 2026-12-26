import { describe, expect, it } from "vitest";
import {
  alternateLinks,
  articleLd,
  breadcrumbLd,
  canonical,
  gameLd,
  HOME_KEYWORDS,
  OG_IMAGE,
  seoMeta,
  SITE_URL,
  websiteLd,
} from "./seo";

describe("page metadata", () => {
  it("shares one canonical identity and supplies accessible social images", () => {
    const meta = seoMeta({
      title: "Gráficos",
      description: "Prévia 3D",
      path: "/visual?utm_source=test#atletas",
    });
    expect(meta.find((tag) => tag["property"] === "og:url")?.["content"]).toBe(
      `${SITE_URL}/visual`,
    );
    expect(canonical("/visual?utm_source=test#atletas")[0]?.href).toBe(`${SITE_URL}/visual`);
    expect(meta.find((tag) => tag["property"] === "og:image")?.["content"]).toBe(OG_IMAGE);
    expect(meta.find((tag) => tag["property"] === "og:image:height")?.["content"]).toBe("640");
    expect(meta.find((tag) => tag["name"] === "twitter:image:alt")?.["content"]).toBeTruthy();
  });
  it("does not assign the cover dimensions to a different image", () => {
    const meta = seoMeta({
      title: "Clube",
      description: "Perfil",
      path: "/clube",
      image: `${SITE_URL}/icon-512.png`,
      imageAlt: "Escudo",
    });
    expect(meta.some((tag) => tag["property"] === "og:image:width")).toBe(false);
    expect(meta.find((tag) => tag["property"] === "og:image:alt")?.["content"]).toBe("Escudo");
  });
  it("connects website, publisher and game without invented ratings", () => {
    const site = JSON.parse(websiteLd().children);
    const game = JSON.parse(gameLd().children);
    expect(site["@graph"][0].mainEntity["@id"]).toBe(game["@id"]);
    expect(game.publisher["@id"]).toBe(site["@graph"][1]["@id"]);
    expect(game.aggregateRating).toBeUndefined();
  });
  it("preserves verifiable article publication and update dates for search", () => {
    const article = JSON.parse(
      articleLd({
        headline: "Guia de scouting",
        description: "Como avaliar jogadores",
        path: "/guia-de-scouting",
        datePublished: "2026-09-18",
        dateModified: "2026-10-13",
      }).children,
    );
    expect(article.datePublished).toBe("2026-09-18");
    expect(article.dateModified).toBe("2026-10-13");
    expect(article.mainEntityOfPage["@id"]).toBe(`${SITE_URL}/guia-de-scouting`);
  });

  it("keeps user-supplied article and breadcrumb names inside JSON-LD", () => {
    const name = '</script><script>alert("x")</script>';
    const article = articleLd({ headline: name, description: name, path: "/guia" });
    const breadcrumbs = breadcrumbLd([{ name, path: "/guia" }]);
    expect(article.children).not.toContain("</script>");
    expect(JSON.parse(article.children).headline).toBe(name);
    expect(JSON.parse(breadcrumbs.children).itemListElement[0].name).toBe(name);
  });
});

describe("language of a page", () => {
  const input = { title: "Title", description: "Description", path: "/en/guides" };
  const locales = (meta: ReturnType<typeof seoMeta>) =>
    meta
      .filter((tag) => tag["property"]?.startsWith("og:locale"))
      .map((tag) => `${tag["property"]} ${tag["content"]}`);

  it("is Portuguese, with no other version, unless the page says otherwise", () => {
    expect(locales(seoMeta(input))).toEqual(["og:locale pt_BR"]);
    const article = articleLd({ headline: "Guia", description: "Guia", path: "/guias" });
    expect(JSON.parse(article.children).inLanguage).toBe("pt-BR");
    expect(JSON.parse(websiteLd().children)["@graph"][0].inLanguage).toBe("pt-BR");
    expect(JSON.parse(gameLd().children)).toMatchObject({ inLanguage: "pt-BR", url: SITE_URL });
  });

  it("names its own social locale and the ones of the other versions", () => {
    const versions = ["pt-BR", "en", "es"] as const;
    expect(locales(seoMeta({ ...input, language: "es", versions }))).toEqual([
      "og:locale es_ES",
      "og:locale:alternate pt_BR",
      "og:locale:alternate en_GB",
    ]);
    expect(locales(seoMeta({ ...input, language: "en", versions: ["pt-BR", "en"] }))).toEqual([
      "og:locale en_GB",
      "og:locale:alternate pt_BR",
    ]);
  });

  it("sends every other language to the Portuguese address", () => {
    const updated = "2026-12-20";
    const links = alternateLinks("/", [{ path: "/", language: "en", address: "/en", updated }]);
    expect(links).toEqual([
      { rel: "alternate", hrefLang: "pt-BR", href: `${SITE_URL}/` },
      { rel: "alternate", hrefLang: "en", href: `${SITE_URL}/en` },
      { rel: "alternate", hrefLang: "x-default", href: `${SITE_URL}/` },
    ]);
  });

  it("keeps the terms of other countries out of the Portuguese home page", () => {
    const published = [...HOME_KEYWORDS, JSON.parse(gameLd().children).keywords].join(", ");
    // Only these two borrow an English name, and Brazilians do type them.
    const own = published
      .replaceAll("alternativa ao football manager", "")
      .replaceAll("football manager grátis", "");
    expect(own).not.toMatch(/football|soccer|\bfree\b|juego|fútbol|jeu|fußball/i);
    expect(HOME_KEYWORDS).toContain("alternativa ao football manager");
    expect(HOME_KEYWORDS).toContain("football manager grátis");
  });
});
