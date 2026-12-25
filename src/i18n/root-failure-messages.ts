import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  missing: "Página não encontrada",
  missingText: "Esta página mudou de endereço ou foi removida.",
  failed: "Não foi possível carregar esta página",
  failedText: "Tente carregar novamente ou volte ao início.",
  retry: "Tentar novamente",
  home: "Voltar ao início",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    missing: "Page not found",
    missingText: "This page moved to another address or was removed.",
    failed: "This page could not be loaded",
    failedText: "Try loading it again or go back to the start.",
    retry: "Try again",
    home: "Back to home",
  },
  es: {
    missing: "Página no encontrada",
    missingText: "Esta página cambió de dirección o fue eliminada.",
    failed: "No se pudo cargar esta página",
    failedText: "Intenta cargarla de nuevo o vuelve al inicio.",
    retry: "Intentar de nuevo",
    home: "Volver al inicio",
  },
};

export const rootFailureMessages = (lang: Lang) => featureMessages(lang, messages);
