import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  loadFailed:
    "Não foi possível carregar este painel. Verifique sua conexão e tente de novo. Se continuar, recarregue a página.",
  retry: "Tentar de novo",
  improve: "Melhorar",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    loadFailed:
      "This panel could not be loaded. Check your connection and try again. If it keeps failing, reload the page.",
    retry: "Try again",
    improve: "Improve",
  },
  es: {
    loadFailed:
      "No se pudo cargar este panel. Revisa tu conexión e inténtalo de nuevo. Si continúa, recarga la página.",
    retry: "Intentar de nuevo",
    improve: "Mejorar",
  },
};

export const panelMessages = (lang: Lang) => featureMessages(lang, messages);
