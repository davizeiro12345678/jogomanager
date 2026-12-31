import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  loading: "Abrindo o multiplayer",
  offline: "O multiplayer precisa de internet",
  offlineHint: "Sua carreira e as partidas contra o computador continuam funcionando sem internet.",

  clubTitle: "Seu clube",
  league: "Liga",
  club: "Clube",
  create: "Criar sala",
  createHint:
    "Você recebe um código para mandar a um amigo. A sala também aparece em Salas abertas até alguém entrar.",
  codeTitle: "Entrar com um código",
  code: "Código da sala",
  enterCode: "Entrar na sala",

  rooms: "Salas abertas",
  refresh: "Atualizar",
  join: "Entrar",
  joinRoom: "Entrar na sala {code}, de {club}",
  empty: "Nenhuma sala aberta agora",
  emptyHint: "Crie a sua e mande o código para um amigo.",
  roomsFailed: "Não foi possível carregar as salas",
  roomsFailedHint: "Confira a internet e tente de novo.",
  history: "Partidas anteriores",
  result: "{home} {hg} x {ag} {away}",
  unknownClub: "Clube não identificado",

  rateLimited: "Você já criou muitas salas nesta hora. Espere um pouco para criar outra.",
  tooManyRooms: "Você já tem três salas ativas. Encerre uma delas para criar outra.",
  verifyEmail: "Confirme o e-mail da sua conta para criar uma sala.",
  invalidClub: "Este clube não pode ser usado no multiplayer. Escolha outro.",
  createFailed: "Não foi possível criar a sala. Tente de novo.",
  roomTaken: "Esta sala já foi ocupada ou fechou. Escolha outra.",
  joinFailed: "Não foi possível entrar na sala. Confira a internet e tente de novo.",
  codeNotFound:
    "Nenhuma sala aberta com este código. Confira o código ou pergunte a quem criou se a sala já foi ocupada ou fechada.",
  codeFailed: "Não foi possível consultar o código. Tente de novo.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    loading: "Opening multiplayer",
    offline: "Multiplayer needs an internet connection",
    offlineHint: "Your career and matches against the computer still work offline.",

    clubTitle: "Your club",
    league: "League",
    club: "Club",
    create: "Create a room",
    createHint:
      "You get a code to send to a friend. The room is also listed in Open rooms until someone joins.",
    codeTitle: "Join with a code",
    code: "Room code",
    enterCode: "Join the room",

    rooms: "Open rooms",
    refresh: "Refresh",
    join: "Join",
    joinRoom: "Join room {code}, hosted by {club}",
    empty: "No open rooms right now",
    emptyHint: "Create your own and send the code to a friend.",
    roomsFailed: "The rooms could not be loaded",
    roomsFailedHint: "Check your connection and try again.",
    history: "Previous matches",
    result: "{home} {hg}-{ag} {away}",
    unknownClub: "Unknown club",

    rateLimited: "You have created many rooms this hour. Wait a while before creating another.",
    tooManyRooms: "You already have three active rooms. Close one of them to create another.",
    verifyEmail: "Confirm your account's email address to create a room.",
    invalidClub: "This club cannot be used in multiplayer. Choose another one.",
    createFailed: "The room could not be created. Try again.",
    roomTaken: "This room is already full or closed. Choose another one.",
    joinFailed: "You could not join the room. Check your connection and try again.",
    codeNotFound:
      "There is no open room with this code. Check it, or ask whoever created the room if it is already full or closed.",
    codeFailed: "The code could not be checked. Try again.",
  },
  es: {
    loading: "Abriendo el multijugador",
    offline: "El multijugador necesita internet",
    offlineHint: "Tu carrera y los partidos contra la computadora siguen funcionando sin internet.",

    clubTitle: "Tu club",
    league: "Liga",
    club: "Club",
    create: "Crear sala",
    createHint:
      "Recibes un código para enviar a un amigo. La sala también aparece en Salas abiertas hasta que alguien entre.",
    codeTitle: "Entrar con un código",
    code: "Código de la sala",
    enterCode: "Entrar en la sala",

    rooms: "Salas abiertas",
    refresh: "Actualizar",
    join: "Entrar",
    joinRoom: "Entrar en la sala {code}, de {club}",
    empty: "No hay salas abiertas ahora",
    emptyHint: "Crea la tuya y envía el código a un amigo.",
    roomsFailed: "No se pudieron cargar las salas",
    roomsFailedHint: "Revisa tu conexión e inténtalo de nuevo.",
    history: "Partidos anteriores",
    result: "{home} {hg}-{ag} {away}",
    unknownClub: "Club no identificado",

    rateLimited: "Ya creaste muchas salas en esta hora. Espera un poco para crear otra.",
    tooManyRooms: "Ya tienes tres salas activas. Cierra una de ellas para crear otra.",
    verifyEmail: "Confirma el correo de tu cuenta para crear una sala.",
    invalidClub: "Este club no se puede usar en el multijugador. Elige otro.",
    createFailed: "No se pudo crear la sala. Inténtalo de nuevo.",
    roomTaken: "Esta sala ya está ocupada o se cerró. Elige otra.",
    joinFailed: "No se pudo entrar en la sala. Revisa tu conexión e inténtalo de nuevo.",
    codeNotFound:
      "No hay ninguna sala abierta con este código. Revísalo o pregunta a quien la creó si ya está ocupada o cerrada.",
    codeFailed: "No se pudo consultar el código. Inténtalo de nuevo.",
  },
};

export type MultiplayerLobbyText = Readonly<Record<keyof typeof pt, string>>;

export const multiplayerLobbyMessages = (lang: Lang): MultiplayerLobbyText =>
  featureMessages(lang, messages);
