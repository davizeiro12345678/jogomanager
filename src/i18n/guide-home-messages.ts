import type { FeatureMessages } from "./feature-messages";

/** The way back, on every reading page. */
export const guideHome: FeatureMessages<"home"> = {
  pt: { home: "Início" },
  en: { home: "Home" },
  es: { home: "Inicio" },
};

/** Shown to who reads another language on a guide that nobody translated yet. */
export const guideLanguage: FeatureMessages<"onlyPortuguese"> = {
  pt: { onlyPortuguese: "Por enquanto, este guia está só em português." },
  en: { onlyPortuguese: "For now, this guide is only in Portuguese." },
  es: { onlyPortuguese: "Por ahora, esta guía solo está en portugués." },
};
