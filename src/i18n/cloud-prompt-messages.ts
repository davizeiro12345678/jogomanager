import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Salve sua carreira na nuvem",
  text: "Entre com Google para continuar em qualquer aparelho e guardar partidas, títulos e compras.",
  go: "Salvar com Google",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Save your career in the cloud",
    text: "Sign in with Google to go on from any device and keep your matches, titles and purchases.",
    go: "Save with Google",
  },
  es: {
    title: "Guarda tu carrera en la nube",
    text: "Entra con Google para seguir en cualquier dispositivo y conservar partidos, títulos y compras.",
    go: "Guardar con Google",
  },
};

export const cloudPromptMessages = (lang: Lang) => featureMessages(lang, messages);
