import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** One sentence for the 3D stage, so it does not carry every word of the scenes. */
const messages: FeatureMessages<"failed"> = {
  pt: { failed: "A cena 3D não carregou. Abrir cena ilustrada." },
  en: { failed: "The 3D scene did not load. Open the illustrated scene." },
  es: { failed: "La escena 3D no cargó. Abrir la escena ilustrada." },
};

export const sceneFallbackMessages = (lang: Lang) => featureMessages(lang, messages);
