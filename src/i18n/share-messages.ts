import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  back: "Voltar ao jogo",
  title: "Compartilhe o jogo",
  intro: "Chame outros treinadores. Envie a mensagem pronta ou copie para publicar onde quiser.",
  ready: "Mensagem pronta",
  message:
    "Conheça o Pro Football Manager 3D: um jogo de futebol manager online e grátis, com partidas em 3D, carreira completa, mercado de transferências e ligas de vários países. Jogue no celular ou computador, sem download.",
  share: "Compartilhar",
  copy: "Copiar mensagem",
  copied: "Mensagem copiada",
  copyFailed: "Não deu para copiar. Selecione o texto da mensagem e copie com o próprio aparelho.",
  direct: "Enviar por",
  copyFirst: "Copiar e publicar",
  copyFirstHint:
    "Estas redes não recebem o texto pronto. Ao tocar, a mensagem é copiada e a rede abre para você colar.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    back: "Back to the game",
    title: "Share the game",
    intro: "Invite other managers. Send the ready message or copy it to post wherever you like.",
    ready: "Ready message",
    message:
      "Meet Pro Football Manager 3D: a free online football manager game with 3D matches, a full career, a transfer market and leagues from many countries. Play on your phone or computer, no download.",
    share: "Share",
    copy: "Copy message",
    copied: "Message copied",
    copyFailed: "It could not be copied. Select the message text and copy it with your device.",
    direct: "Send by",
    copyFirst: "Copy and post",
    copyFirstHint:
      "These networks do not take a ready text. When you tap one, the message is copied and the network opens for you to paste it.",
  },
  es: {
    back: "Volver al juego",
    title: "Comparte el juego",
    intro:
      "Invita a otros entrenadores. Envía el mensaje listo o cópialo para publicarlo donde quieras.",
    ready: "Mensaje listo",
    message:
      "Conoce Pro Football Manager 3D: un juego de fútbol manager online y gratis, con partidos en 3D, carrera completa, mercado de fichajes y ligas de varios países. Juega en el móvil o el ordenador, sin descargas.",
    share: "Compartir",
    copy: "Copiar mensaje",
    copied: "Mensaje copiado",
    copyFailed: "No se pudo copiar. Selecciona el texto del mensaje y cópialo con tu dispositivo.",
    direct: "Enviar por",
    copyFirst: "Copiar y publicar",
    copyFirstHint:
      "Estas redes no reciben el texto listo. Al tocar una, el mensaje se copia y la red se abre para que lo pegues.",
  },
};

export type ShareText = Readonly<Record<keyof typeof pt, string>>;
export const shareMessages = (lang: Lang): ShareText => featureMessages(lang, messages);
