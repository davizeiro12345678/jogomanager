import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  store: "Loja",
  storeHint:
    "O jogo fica pausado. Se você precisar entrar na conta, a loja abre em outra página e esta partida não é salva.",
  closeStore: "Fechar loja",
  chat: "Chat global",
  chatHint: "Converse com outros técnicos sem perder o jogo.",
  closeChat: "Fechar chat",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    store: "Store",
    storeHint:
      "The match is paused. If you need to sign in, the store opens on another page and this match is not saved.",
    closeStore: "Close store",
    chat: "Global chat",
    chatHint: "Talk to other managers without missing the match.",
    closeChat: "Close chat",
  },
  es: {
    store: "Tienda",
    storeHint:
      "El partido queda en pausa. Si necesitas entrar en tu cuenta, la tienda se abre en otra página y este partido no se guarda.",
    closeStore: "Cerrar tienda",
    chat: "Chat global",
    chatHint: "Habla con otros entrenadores sin perderte el partido.",
    closeChat: "Cerrar chat",
  },
};

export const matchDrawerMessages = (lang: Lang) => featureMessages(lang, messages);
