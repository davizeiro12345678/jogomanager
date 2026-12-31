import type { Lang } from "./locale-catalog";
import { featureMessages, type FeatureMessages } from "./feature-messages";

const pt = {
  heading: "Chat privado da sala",
  showOpponent: "Mostrar mensagens do adversário",
  hideOpponent: "Ocultar mensagens do adversário",
  show: "Mostrar",
  hide: "Ocultar",
  reportLabel: "Denunciar abuso ou comportamento suspeito no multiplayer (abre em outra aba)",
  report: "Denunciar",
  checking: "Verificando acesso à sala…",
  unavailable: "O chat desta sala não está disponível agora.",
  empty: "Converse com seu adversário aqui.",
  hidden:
    "As mensagens do adversário estão ocultas neste aparelho. A moderação continua funcionando.",
  you: "Você",
  opponent: "Adversário",
  message: "Mensagem…",
  send: "Enviar mensagem",
  tooFast: "Você está escrevendo rápido demais. Espere um instante e envie de novo.",
  blocked:
    "Esta mensagem não pode ser enviada. Evite ofensas, links, telefone, e-mail, repetições e texto todo em maiúsculas.",
  muted: "Você está sem poder escrever no chat até {time}.",
};
export const ROOM_CHAT_MESSAGES: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    heading: "Private room chat",
    showOpponent: "Show opponent messages",
    hideOpponent: "Hide opponent messages",
    show: "Show",
    hide: "Hide",
    reportLabel: "Report abusive or suspicious multiplayer behavior (opens in a new tab)",
    report: "Report",
    checking: "Checking room access…",
    unavailable: "This room's chat is not available right now.",
    empty: "Talk to your opponent here.",
    hidden: "Opponent messages are hidden on this device. Moderation stays on.",
    you: "You",
    opponent: "Opponent",
    message: "Message…",
    send: "Send message",
    tooFast: "You are writing too fast. Wait a moment and send it again.",
    blocked:
      "This message cannot be sent. Avoid insults, links, phone numbers, email, repeats and all capital letters.",
    muted: "You cannot write in the chat until {time}.",
  },
  es: {
    heading: "Chat privado de la sala",
    showOpponent: "Mostrar mensajes del rival",
    hideOpponent: "Ocultar mensajes del rival",
    show: "Mostrar",
    hide: "Ocultar",
    reportLabel:
      "Denunciar abuso o comportamiento sospechoso en multijugador (se abre en otra pestaña)",
    report: "Denunciar",
    checking: "Verificando acceso a la sala…",
    unavailable: "El chat de esta sala no está disponible ahora.",
    empty: "Habla con tu rival aquí.",
    hidden: "Los mensajes del rival están ocultos en este dispositivo. La moderación sigue activa.",
    you: "Tú",
    opponent: "Rival",
    message: "Mensaje…",
    send: "Enviar mensaje",
    tooFast: "Escribes demasiado rápido. Espera un momento y envíalo de nuevo.",
    blocked:
      "Este mensaje no se puede enviar. Evita insultos, enlaces, teléfonos, correos, repeticiones y texto todo en mayúsculas.",
    muted: "No puedes escribir en el chat hasta {time}.",
  },
};
export const roomChatMessages = (lang: Lang) => featureMessages(lang, ROOM_CHAT_MESSAGES);
