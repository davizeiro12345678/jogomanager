import type { MatchTrouble } from "@/game/simWorkerClient";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const messages: FeatureMessages<MatchTrouble> = {
  pt: {
    continued: "Houve uma falha, mas a partida continua do mesmo ponto.",
    stopped: "Uma falha parou a partida e ela não pode continuar. Saia e comece de novo.",
    refused: "O último comando não foi aplicado. Tente de novo.",
  },
  en: {
    continued: "Something failed, but the match goes on from the same point.",
    stopped: "A failure stopped the match and it cannot go on. Leave and start again.",
    refused: "The last command was not applied. Try again.",
  },
  es: {
    continued: "Hubo un fallo, pero el partido sigue desde el mismo punto.",
    stopped: "Un fallo detuvo el partido y no puede continuar. Sal y empieza de nuevo.",
    refused: "La última orden no se aplicó. Inténtalo de nuevo.",
  },
};

export const matchTroubleMessages = (lang: Lang) => featureMessages(lang, messages);
