import { type FeatureMessages, featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

/** How a result is written in the save: vitória, empate, derrota. */
export type FormLetter = "V" | "E" | "D";

const pt = {
  V: "Vitória",
  E: "Empate",
  D: "Derrota",
  season: "Temporada {n}",
  round: "Rodada {n}",
  league: "Liga",
  home: "em casa",
  away: "fora",
  versus: "contra",
};
const RESULTS: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    V: "Win",
    E: "Draw",
    D: "Loss",
    season: "Season {n}",
    round: "Round {n}",
    league: "League",
    home: "home",
    away: "away",
    versus: "against",
  },
  es: {
    V: "Victoria",
    E: "Empate",
    D: "Derrota",
    season: "Temporada {n}",
    round: "Jornada {n}",
    league: "Liga",
    home: "en casa",
    away: "fuera",
    versus: "contra",
  },
};

export const RESULT_TONE = { V: "good", E: "neutral", D: "bad" } as const;
export const resultLetter = ({ gf, ga }: { gf: number; ga: number }): FormLetter =>
  gf > ga ? "V" : gf === ga ? "E" : "D";
export const useResultWords = () => featureMessages(useT().lang, RESULTS);
