import type { MatchEventLog } from "@/game/types";
import { featureMessageLanguage, featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";
import { MATCH_EVENT_MESSAGES, type MatchEventKey } from "./match-event-messages";

type EventType = MatchEventLog["type"];
type ExtraEvent = Exclude<EventType, MatchEventKey | "yellow" | "red">;

const extraMessages: FeatureMessages<ExtraEvent> = {
  pt: {
    offside: "Impedimento",
    penalty: "Pênalti",
    freekick: "Cobrança de falta",
    injury: "Lesão",
    talk: "Conversa com a equipe",
    crowd: "Torcida",
    shootout: "Disputa de pênaltis",
  },
  en: {
    offside: "Offside",
    penalty: "Penalty",
    freekick: "Free kick",
    injury: "Injury",
    talk: "Team talk",
    crowd: "Crowd",
    shootout: "Penalty shootout",
  },
  es: {
    offside: "Fuera de juego",
    penalty: "Penalti",
    freekick: "Tiro libre",
    injury: "Lesión",
    talk: "Charla con el equipo",
    crowd: "Afición",
    shootout: "Tanda de penaltis",
  },
};

export function quickMatchEventCopy(lang: Lang, type: EventType): { lang: Lang; label: string } {
  const phrasebook = MATCH_EVENT_MESSAGES[lang];
  switch (type) {
    case "yellow":
      return { lang, label: phrasebook.card };
    case "red":
      return { lang, label: phrasebook.redCard };
    case "offside":
    case "penalty":
    case "freekick":
    case "injury":
    case "talk":
    case "crowd":
    case "shootout": {
      const language = featureMessageLanguage(lang);
      return {
        lang: language === "pt" ? "pt-BR" : language,
        label: featureMessages(lang, extraMessages)[type],
      };
    }
    default:
      return { lang, label: phrasebook[type] };
  }
}
