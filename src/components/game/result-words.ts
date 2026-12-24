import { featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

/** How a result is written in the save: vitória, empate, derrota. */
export type FormLetter = "V" | "E" | "D";

const RESULTS = {
  pt: { V: "Vitória", E: "Empate", D: "Derrota" },
  en: { V: "Win", E: "Draw", D: "Loss" },
  es: { V: "Victoria", E: "Empate", D: "Derrota" },
};

export const RESULT_TONE = { V: "good", E: "neutral", D: "bad" } as const;
export const useResultWords = () => featureMessages(useT().lang, RESULTS);
