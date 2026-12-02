import { featureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const messages = {
  pt: { title: "Classificação" },
  en: { title: "Standings" },
  es: { title: "Clasificación" },
};

export function standingsMessages(lang: Lang) {
  return featureMessages(lang, messages);
}
