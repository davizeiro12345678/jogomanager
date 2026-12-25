import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** The room after joining it: waiting, confirming the score and finished. */
const pt = {
  title: "Sua sala",
  code: "Código da sala",
  copy: "Copiar código",
  copied: "Código copiado",
  leave: "Sair da sala",
  host: "Anfitrião",
  guest: "Visitante",
  ready: "Pronto",
  noGuest: "Esperando alguém entrar",
  unknownClub: "Clube não identificado",
  shareHint: "Mande o código para um amigo. Quando ele entrar, você pode começar.",
  readyHint: "Os dois times estão prontos.",
  waitHost: "Esperando o anfitrião começar a partida.",
  start: "Começar a partida",
  startFailed: "A sala não está pronta para começar. Espere um pouco e tente de novo.",
  confirming: "O servidor está confirmando o placar. A sala se atualiza sozinha.",
  leaveSettling: "O placar está sendo confirmado. Espere alguns instantes para sair.",
  leaveFailed: "Não foi possível sair agora. Tente de novo.",

  finished: "Partida encerrada",
  won: "Você venceu",
  lost: "Você perdeu",
  draw: "Empate",
  closed: "Sala encerrada",
  closedHint: "Esta partida terminou sem placar oficial.",
  back: "Voltar às salas",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Your room",
    code: "Room code",
    copy: "Copy code",
    copied: "Code copied",
    leave: "Leave the room",
    host: "Host",
    guest: "Guest",
    ready: "Ready",
    noGuest: "Waiting for someone to join",
    unknownClub: "Unknown club",
    shareHint: "Send the code to a friend. You can start when they join.",
    readyHint: "Both teams are ready.",
    waitHost: "Waiting for the host to start the match.",
    start: "Start the match",
    startFailed: "The room is not ready to start. Wait a moment and try again.",
    confirming: "The server is confirming the score. The room updates by itself.",
    leaveSettling: "The score is being confirmed. Wait a moment to leave.",
    leaveFailed: "You could not leave just now. Try again.",

    finished: "Match over",
    won: "You won",
    lost: "You lost",
    draw: "Draw",
    closed: "Room closed",
    closedHint: "This match ended without an official score.",
    back: "Back to the rooms",
  },
  es: {
    title: "Tu sala",
    code: "Código de la sala",
    copy: "Copiar código",
    copied: "Código copiado",
    leave: "Salir de la sala",
    host: "Anfitrión",
    guest: "Visitante",
    ready: "Listo",
    noGuest: "Esperando que alguien entre",
    unknownClub: "Club no identificado",
    shareHint: "Envía el código a un amigo. Cuando entre, puedes empezar.",
    readyHint: "Los dos equipos están listos.",
    waitHost: "Esperando que el anfitrión empiece el partido.",
    start: "Empezar el partido",
    startFailed: "La sala no está lista para empezar. Espera un poco e inténtalo de nuevo.",
    confirming: "El servidor está confirmando el marcador. La sala se actualiza sola.",
    leaveSettling: "Se está confirmando el marcador. Espera unos instantes para salir.",
    leaveFailed: "No se pudo salir ahora. Inténtalo de nuevo.",

    finished: "Partido terminado",
    won: "Ganaste",
    lost: "Perdiste",
    draw: "Empate",
    closed: "Sala cerrada",
    closedHint: "Este partido terminó sin marcador oficial.",
    back: "Volver a las salas",
  },
};

export type MultiplayerRoomText = Readonly<Record<keyof typeof pt, string>>;

export const multiplayerRoomMessages = (lang: Lang): MultiplayerRoomText =>
  featureMessages(lang, messages);
