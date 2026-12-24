import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";
const messages: FeatureMessages<"label"> = {
  pt: { label: "Apito do árbitro" },
  en: { label: "Referee whistle" },
  es: { label: "Silbato del árbitro" },
};
export const refereeWhistleMessages = (lang: Lang) => featureMessages(lang, messages);
