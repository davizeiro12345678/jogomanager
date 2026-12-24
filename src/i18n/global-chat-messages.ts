import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Chat global",
  description: "Converse com outros treinadores.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: { title: "Global chat", description: "Talk to other managers." },
  es: { title: "Chat global", description: "Habla con otros entrenadores." },
};

export type GlobalChatText = Readonly<Record<keyof typeof pt, string>>;

export const globalChatMessages = (lang: Lang): GlobalChatText => featureMessages(lang, messages);
