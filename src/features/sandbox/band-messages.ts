import { featureMessages, type FeatureMessages } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";

/** Said on every career screen, so apart from the texts of the free-play page. */
const messages: FeatureMessages<"badge" | "hint" | "controls" | "leave"> = {
  pt: {
    badge: "Jogo livre",
    hint: "Fica só neste aparelho e não conta para conquistas.",
    controls: "Abrir controles",
    leave: "Voltar à minha carreira",
  },
  en: {
    badge: "Free play",
    hint: "It stays on this device and does not count for achievements.",
    controls: "Open controls",
    leave: "Back to my career",
  },
  es: {
    badge: "Juego libre",
    hint: "Queda solo en este dispositivo y no cuenta para logros.",
    controls: "Abrir controles",
    leave: "Volver a mi carrera",
  },
};

export const bandMessages = (lang: Lang) => featureMessages(lang, messages);
