import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The one line about the next match, above the title of the career pages. */
const pt = {
  next: "Próximo jogo",
  home: "Em casa",
  away: "Fora de casa",
  prepare: "Preparar jogo",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    next: "Next match",
    home: "Home",
    away: "Away",
    prepare: "Prepare the match",
  },
  es: {
    next: "Próximo partido",
    home: "En casa",
    away: "A domicilio",
    prepare: "Preparar el partido",
  },
};

export const nextGameStripMessages = (lang: Lang) => featureMessages(lang, messages);
