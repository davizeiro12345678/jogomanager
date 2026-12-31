import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The save keeps the English code; the screen shows the one the reader's TV uses. */
const messages: FeatureMessages<"GK" | "DF" | "MF" | "FW"> = {
  pt: { GK: "GOL", DF: "DEF", MF: "MEI", FW: "ATA" },
  en: { GK: "GK", DF: "DF", MF: "MF", FW: "FW" },
  es: { GK: "POR", DF: "DEF", MF: "MED", FW: "DEL" },
};

export const positionCodes = (lang: Lang) => featureMessages(lang, messages);
