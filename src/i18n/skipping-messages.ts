import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = { rest: "Jogando o resto da partida…" };

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: { rest: "Playing the rest of the match…" },
  es: { rest: "Jugando el resto del partido…" },
};

export const skippingMessages = (lang: Lang) => featureMessages(lang, messages);
