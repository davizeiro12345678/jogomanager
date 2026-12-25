import { describe, expect, it } from "vitest";
import { careerValueText, productName, themeNames } from "@/i18n/product-messages";
import { STORE_PACKS } from "./store-catalog";
import { careerValue, parseOfferContents } from "./store-value";

const contents = (
  c: Partial<{ coins: number; scoutReports: number; trainingBoosts: number; themes: string[] }>,
) => parseOfferContents({ coins: 0, scoutReports: 0, trainingBoosts: 0, themes: [], ...c });
const inPortuguese = (...offer: Parameters<typeof careerValue>) =>
  careerValueText(careerValue(...offer), "pt-BR", "pt");

describe("store career value", () => {
  it("values items at the in-game exchange rates (150 per report, 400 per boost)", () => {
    expect(
      careerValue("training", contents({ scoutReports: 3, trainingBoosts: 10 })).coinEquivalent,
    ).toBe(4450);
    expect(careerValue("coins", contents({ coins: 250, scoutReports: 1 })).coinEquivalent).toBe(
      400,
    );
  });
  it("explains that each boost is one week of +25% evolution and +5 recovery", () => {
    const training = inPortuguese("training", contents({ trainingBoosts: 10 })).benefits[0]!;
    expect(training.title).toBe("Semanas de treino turbinado: 10");
    expect(training.hint).toContain("+25%");
    expect(training.hint).toContain("+5");
  });
  it("counts five young prospects per scout report", () => {
    expect(inPortuguese("scout", contents({ scoutReports: 15 })).benefits[0]!.hint).toContain(
      "75 jovens",
    );
  });
  it("season pass is 300 coins a week, about 1200 a month", () => {
    const pass = careerValue("pass", null);
    expect(pass.benefits[0]!.values).toEqual({ n: 300, m: 1200 });
    expect(pass.coinEquivalent).toBe(1200);
    expect(inPortuguese("pass", null, { annual: true }).lead).toContain("10");
  });
  it("marks cosmetics as appearance-only", () => {
    const value = inPortuguese("cosmetic", contents({ coins: 150, themes: ["stadium_tifo"] }));
    expect(value.benefits.find((b) => b.kind === "cosmetic")!.hint).toBe(
      "Só aparência, não altera resultados: mosaicos da torcida.",
    );
  });
  it("says both things a coin bundle pays for, in the three languages", () => {
    const value = careerValue("coins", contents({ coins: 2000 }));
    const hint = (lang: "pt-BR" | "en" | "es", locale: "pt" | "en" | "es") =>
      careerValueText(value, lang, locale).benefits[0]!.hint;
    expect(hint("pt-BR", "pt")).toBe(
      "O que elas pagam: relatórios de olheiro (13) ou treinos turbinados (5).",
    );
    expect(hint("en", "en")).toMatch(/13.*5/);
    expect(hint("es", "es")).toMatch(/13.*5/);
  });
  it("does not promise a boost that a small bundle cannot pay", () => {
    expect(inPortuguese("coins", contents({ coins: 250 })).benefits[0]!.hint).toBe(
      "Relatórios de olheiro que elas pagam: 1.",
    );
  });
  it("lists nothing the bundle does not have", () => {
    expect(careerValue("coins", contents({ coins: 250 })).benefits.map((b) => b.kind)).toEqual([
      "coins",
    ]);
  });
});

describe("store headline", () => {
  it("leads with the dominant item: scouting pack talks about talent", () => {
    expect(
      inPortuguese("scout", parseOfferContents({ scoutReports: 15, trainingBoosts: 1 })).lead,
    ).toBe("Encontra talentos antes dos rivais.");
  });
});

describe("service packs", () => {
  it("values a treatment at 250 coins and an opponent report at 100", () => {
    expect(careerValue("medical", parseOfferContents({ injuryTreatments: 5 })).coinEquivalent).toBe(
      1250,
    );
    expect(
      careerValue("tactical", parseOfferContents({ opponentReports: 10 })).coinEquivalent,
    ).toBe(1000);
  });
});

describe("bundle names", () => {
  it("names every bundle of the catalogue as the catalogue does", () => {
    for (const pack of STORE_PACKS) expect(productName(pack.key, "pt")).toBe(pack.name);
  });
  it("has its own name in the other languages", () => {
    for (const locale of ["en", "es"] as const) {
      const names = STORE_PACKS.map((pack) => productName(pack.key, locale, pack.name));
      expect(new Set(names).size).toBe(STORE_PACKS.length);
      expect(names).not.toContain("Baú de moedas");
    }
  });
  it("names the monthly pass by its old key and shows an unknown bundle as saved", () => {
    expect(productName("season_pass_monthly", "en")).toBe("Season pass");
    expect(productName("novo", "en", "Pacote novo")).toBe("Pacote novo");
    // Off sale, but an old receipt still has to name it.
    expect(productName("theme_pack", "en", "Temas e escudos")).toBe("Theme bundle");
  });
  it("translates the looks", () => {
    expect(themeNames(["premium_gold", "neon_stadium"], "en")).toBe("gold theme, neon stadium");
  });
});
