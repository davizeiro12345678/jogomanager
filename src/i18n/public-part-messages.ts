import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The few words every public page may need before its own catalogue arrives. */
const pt = {
  loadingPage: "Carregando página",
  playFree: "Jogar grátis",
  joinDiscord: "Entrar no Discord",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: { loadingPage: "Loading page", playFree: "Play for free", joinDiscord: "Join the Discord" },
  es: {
    loadingPage: "Cargando página",
    playFree: "Jugar gratis",
    joinDiscord: "Entrar en Discord",
  },
};

export const publicPartMessages = (lang: Lang) => featureMessages(lang, messages);
