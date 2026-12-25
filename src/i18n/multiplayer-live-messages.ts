import type { Lang } from "./locale-catalog";
import { featureMessages, type FeatureMessages } from "./feature-messages";

const pt = {
  title: "Multiplayer: {home} x {away}",
  camera: "Câmera",
  chat: "Chat",
  chatLabel: "Conversa privada durante a partida",
  previewNotice: "A animação é uma prévia. O placar oficial vem do servidor.",
  authorityConnecting: "Conectando à partida oficial…",
  authorityConnected: "Placar oficial. A animação em 3D é só uma prévia.",
  authorityUnavailable:
    "Sem conexão com a partida oficial. Nenhum resultado deste aparelho será publicado.",
  authorityForfeitPending: "Confirmando desistência…",
  backToDashboard: "Voltar ao painel",
  quality: "Qualidade gráfica: {level}. Toque para mudar",
  quality_alta: "Alta",
  quality_media: "Média",
  quality_baixa: "Baixa",
  offline: "Reconectando à sala",
  offlineHint:
    "A partida parou neste aparelho. Quando a internet voltar, o placar vem do servidor.",
  reconnecting: "Reconectando",
  finish: "Encerrar",
  leave: "Abandonar",
  leaveForfeits: "Abandonar conta como desistência e dá a vitória ao adversário. Quer sair?",
  leaveCloses: "Abandonar encerra a partida para os dois, sem placar. Quer sair?",
  leaveUnconfirmed:
    "O placar oficial ainda está sendo confirmado. Se você sair agora, a partida pode ficar sem placar.",
  leaveYes: "Sim, sair",
  stay: "Continuar na partida",
};
export const MULTIPLAYER_LIVE_MESSAGES: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Multiplayer: {home} vs {away}",
    camera: "Camera",
    chat: "Chat",
    chatLabel: "Private match conversation",
    previewNotice: "The animation is a preview. The official score comes from the server.",
    authorityConnecting: "Connecting to the official match…",
    authorityConnected: "Official score. The 3D animation is only a preview.",
    authorityUnavailable:
      "No connection to the official match. No result from this device will be published.",
    authorityForfeitPending: "Confirming forfeit…",
    backToDashboard: "Back to dashboard",
    quality: "Graphics quality: {level}. Tap to change",
    quality_alta: "High",
    quality_media: "Medium",
    quality_baixa: "Low",
    offline: "Reconnecting to the room",
    offlineHint:
      "The match is paused on this device. When the connection returns, the score comes from the server.",
    reconnecting: "Reconnecting",
    finish: "Finish",
    leave: "Leave",
    leaveForfeits: "Leaving counts as a forfeit and gives your opponent the win. Leave anyway?",
    leaveCloses: "Leaving ends the match for both players, without a score. Leave anyway?",
    leaveUnconfirmed:
      "The official score is still being confirmed. If you leave now, the match may end without a score.",
    leaveYes: "Yes, leave",
    stay: "Stay in the match",
  },
  es: {
    title: "Multijugador: {home} contra {away}",
    camera: "Cámara",
    chat: "Chat",
    chatLabel: "Conversación privada durante el partido",
    previewNotice: "La animación es una vista previa. El marcador oficial viene del servidor.",
    authorityConnecting: "Conectando con el partido oficial…",
    authorityConnected: "Marcador oficial. La animación 3D es solo una vista previa.",
    authorityUnavailable:
      "Sin conexión con el partido oficial. No se publicará ningún resultado de este dispositivo.",
    authorityForfeitPending: "Confirmando abandono…",
    backToDashboard: "Volver al panel",
    quality: "Calidad gráfica: {level}. Toca para cambiarla",
    quality_alta: "Alta",
    quality_media: "Media",
    quality_baixa: "Baja",
    offline: "Reconectando con la sala",
    offlineHint:
      "El partido se detuvo en este dispositivo. Cuando vuelva internet, el marcador vendrá del servidor.",
    reconnecting: "Reconectando",
    finish: "Finalizar",
    leave: "Abandonar",
    leaveForfeits: "Abandonar cuenta como derrota y le da la victoria a tu rival. ¿Quieres salir?",
    leaveCloses: "Abandonar termina el partido para los dos, sin marcador. ¿Quieres salir?",
    leaveUnconfirmed:
      "El marcador oficial todavía se está confirmando. Si sales ahora, el partido puede quedar sin marcador.",
    leaveYes: "Sí, salir",
    stay: "Seguir en el partido",
  },
};
export const multiplayerLiveMessages = (lang: Lang) =>
  featureMessages(lang, MULTIPLAYER_LIVE_MESSAGES);
