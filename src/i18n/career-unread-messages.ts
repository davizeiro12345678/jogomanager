import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Said instead of "no active career" while the save could not be read. */
const pt = {
  title: "Não deu para abrir a sua carreira",
  hint: "Nada foi apagado. Confira a internet e tente de novo.",
  trying: "Tentando abrir de novo…",
  retry: "Tentar de novo",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Your career could not be opened",
    hint: "Nothing was deleted. Check your connection and try again.",
    trying: "Trying to open it again…",
    retry: "Try again",
  },
  es: {
    title: "No se pudo abrir tu carrera",
    hint: "No se borró nada. Revisa la conexión e inténtalo de nuevo.",
    trying: "Intentando abrirla de nuevo…",
    retry: "Intentar de nuevo",
  },
};

export const careerUnreadMessages = (lang: Lang) => featureMessages(lang, messages);
