import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const messages: FeatureMessages<"label" | "accessibleLabel"> = {
  pt: { label: "Força", accessibleLabel: "Força de referência" },
  en: { label: "Strength", accessibleLabel: "Reference strength" },
  es: { label: "Fuerza", accessibleLabel: "Fuerza de referencia" },
};

export const quickMatchStrengthMessages = (lang: Lang) => featureMessages(lang, messages);
