import { featureMessages, type FeatureMessages } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";

/** Said on every career screen, so apart from the texts of the free-play page. */
const messages: FeatureMessages<
  "badge" | "hint" | "controls" | "leave" | "athletes" | "athletesHint" | "athletesOpen"
> = {
  pt: {
    badge: "Jogo livre",
    hint: "Fica só neste aparelho e não conta para conquistas.",
    controls: "Abrir controles",
    leave: "Voltar à minha carreira",
    athletes: "Seus atletas ficam no jogo normal",
    athletesHint:
      "Você está no jogo livre. Volte ao jogo normal para criar um atleta ou jogar com ele.",
    athletesOpen: "Abrir meus atletas",
  },
  en: {
    badge: "Free play",
    hint: "It stays on this device and does not count for achievements.",
    controls: "Open controls",
    leave: "Back to my career",
    athletes: "Your athletes are in the normal game",
    athletesHint:
      "You are in free play. Go back to the normal game to create an athlete or play as one.",
    athletesOpen: "Open my athletes",
  },
  es: {
    badge: "Juego libre",
    hint: "Queda solo en este dispositivo y no cuenta para logros.",
    controls: "Abrir controles",
    leave: "Volver a mi carrera",
    athletes: "Tus atletas están en el juego normal",
    athletesHint:
      "Estás en el juego libre. Vuelve al juego normal para crear un atleta o jugar con él.",
    athletesOpen: "Abrir mis atletas",
  },
};

export const bandMessages = (lang: Lang) => featureMessages(lang, messages);
