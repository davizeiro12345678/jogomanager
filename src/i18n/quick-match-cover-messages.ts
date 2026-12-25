import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  swap: "Inverter times",
  difficulty: "Dificuldade",
  loadError: "Os times não abriram. Confira a internet e tente de novo.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    swap: "Swap teams",
    difficulty: "Difficulty",
    loadError: "The teams did not open. Check your connection and try again.",
  },
  es: {
    swap: "Intercambiar equipos",
    difficulty: "Dificultad",
    loadError: "Los equipos no se abrieron. Revisa la conexión e inténtalo de nuevo.",
  },
};

export type QuickMatchCoverText = Readonly<Record<keyof typeof pt, string>>;
export const quickMatchCoverMessages = (lang: Lang): QuickMatchCoverText =>
  featureMessages(lang, messages);
