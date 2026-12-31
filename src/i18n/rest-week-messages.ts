import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** A league with an odd number of clubs leaves one of them out each round. */
const messages: FeatureMessages<"title" | "hint" | "go"> = {
  pt: {
    title: "Folga na rodada {n}",
    hint: "Seu clube não joga agora. Avance a rodada para seguir a temporada.",
    go: "Avançar a rodada",
  },
  en: {
    title: "No match in round {n}",
    hint: "Your club rests now. Move the round on to continue the season.",
    go: "Move the round on",
  },
  es: {
    title: "Descanso en la jornada {n}",
    hint: "Tu club no juega ahora. Avanza la jornada para seguir la temporada.",
    go: "Avanzar la jornada",
  },
};

export const restWeekMessages = (lang: Lang) => featureMessages(lang, messages);
