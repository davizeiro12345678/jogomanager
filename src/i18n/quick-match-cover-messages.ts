import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  swap: "Inverter times",
  difficulty: "Dificuldade",
  loadError: "Os times não abriram. Confira a internet e tente de novo.",
  startError:
    "A partida não abriu. Confira a internet e tente de novo. Se não der, recarregue a página.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    swap: "Swap teams",
    difficulty: "Difficulty",
    loadError: "The teams did not open. Check your connection and try again.",
    startError:
      "The match did not open. Check your connection and try again. If it still fails, refresh the page.",
  },
  es: {
    swap: "Intercambiar equipos",
    difficulty: "Dificultad",
    loadError: "Los equipos no se abrieron. Revisa la conexión e inténtalo de nuevo.",
    startError:
      "El partido no se abrió. Revisa la conexión e inténtalo de nuevo. Si vuelve a fallar, recarga la página.",
  },
};

export type QuickMatchCoverText = Readonly<Record<keyof typeof pt, string>>;
export const quickMatchCoverMessages = (lang: Lang): QuickMatchCoverText =>
  featureMessages(lang, messages);
