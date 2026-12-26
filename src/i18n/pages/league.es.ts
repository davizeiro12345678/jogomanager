import type { LeagueWords } from "./league";

const es: LeagueWords = {
  standings: "Clasificación",
  group: "Grupo {n}",
  groupStandings: "Clasificación: {group}",
  updated: "{country} · Actualizado el {date}",
  onThisPage: "En esta página",
  shortcuts: {
    analise: "Análisis",
    artilharia: "Goleadores",
    promessas: "Promesas",
    "casa-fora": "Casa y fuera",
    desfalques: "Bajas",
    faq: "Preguntas",
  },
  play: "Dirigir un club de esta liga",
  scoutingGuide: "Guía de ojeadores",
  emptyTitle: "La clasificación todavía no ha llegado",
  emptyHint: "Los datos de esta liga se están actualizando. Vuelve dentro de unas horas.",
  allTables: "Ver todas las clasificaciones",

  position: "Posición",
  club: "Club",
  columns: [
    { short: "Pts", name: "Puntos" },
    { short: "PJ", name: "Partidos jugados" },
    { short: "G", name: "Ganados" },
    { short: "E", name: "Empatados" },
    { short: "P", name: "Perdidos" },
    { short: "GF", name: "Goles a favor" },
    { short: "GC", name: "Goles en contra" },
    { short: "DG", name: "Diferencia de goles" },
  ],
  form: "Forma",
  formHint: "Forma: últimos cinco partidos",
  results: {
    W: { short: "G", name: "victoria" },
    D: { short: "E", name: "empate" },
    L: { short: "P", name: "derrota" },
  },
  swipe: "Desliza la tabla hacia un lado para ver más números.",

  analysisTitle: "Análisis de la temporada",
  leadLevel:
    "<b>{team}</b> lidera con {points} puntos en {played} partidos, empatado a puntos con {second}.",
  leadOne:
    "<b>{team}</b> lidera con {points} puntos en {played} partidos, 1 punto por delante de {second}.",
  leadMany:
    "<b>{team}</b> lidera con {points} puntos en {played} partidos, {gap} puntos por delante de {second}.",
  groupLevel:
    "<b>{team}</b> lidera el grupo 1 con {points} puntos en {played} partidos, empatado a puntos con {second}.",
  groupOne:
    "<b>{team}</b> lidera el grupo 1 con {points} puntos en {played} partidos, 1 punto por delante de {second}.",
  groupMany:
    "<b>{team}</b> lidera el grupo 1 con {points} puntos en {played} partidos, {gap} puntos por delante de {second}.",
  average: "La media es de {n} goles por partido.",
  bestAttack: "Mejor ataque",
  scored: "{n} goles marcados",
  bestDefence: "Mejor defensa",
  conceded: "{n} goles encajados",
  bestHome: "Más fuerte en casa",
  bestAway: "Mejor visitante",
  record: "{win} G, {draw} E, {lose} P",
  bestForm:
    "El equipo en mejor forma en las últimas cinco jornadas es <b>{team}</b>: {n} de 15 puntos posibles. En el juego, un equipo en buena racha suele tener la moral alta. Vale la pena reforzar el centro del campo para mantenerla.",
  chooseTitle: "¿Qué club elegir en tu carrera?",
  choose:
    "¿Quieres presión por el título desde la primera jornada? Dirige a {leader}. ¿Prefieres un reto de reconstrucción? Los clubes de la mitad baja de la tabla, como {low}, piden buenos fichajes y paciencia de la directiva.",

  scorer: "El máximo goleador es <b>{name}</b> ({team}), con {goals} goles en {apps} partidos.",
  scorerAverage:
    "El máximo goleador es <b>{name}</b> ({team}), con {goals} goles en {apps} partidos, una media de {average} por partido.",
  scorerMinutes:
    "El máximo goleador es <b>{name}</b> ({team}), con {goals} goles en {apps} partidos, una media de {average} por partido y un gol cada {minutes} minutos.",
  assister: "Quien más asistencias da es {name} ({team}), con {n}.",
  scorersTitle: "Goleadores",
  assistersTitle: "Líderes en asistencias",
  age: "{n} años",
  goals: "{n} goles",
  assists: "{n} asistencias",
  matches: "{n} partidos",

  prospectsTitle: "Promesas para fichar en el modo carrera",
  prospects:
    "Jugadores de hasta 23 años que ya aparecen entre los mejores de la temporada. En el juego, los futbolistas jóvenes progresan con entrenamiento y minutos en el campo. Ficharlos pronto suele costar menos que esperar a que suba el precio.",
  prospect: "Goles: {goals} · Asistencias: {assists}",
  prospectRated: "Goles: {goals} · Asistencias: {assists} · Nota: {rating}",

  venueTitle: "Casa y fuera: quién depende de jugar en casa",
  strongHome: "Fuertes solo en casa",
  strongAway: "Rinden bien fuera",
  venuePoints: "Puntos por partido en casa: {home} · fuera: {away}",
  venueTip:
    "En el juego, contra un equipo que depende de su propia afición, cierra el centro del campo cuando juegues en su casa y presiona arriba cuando visite tu estadio.",

  stakesTitle: "Lo que está en juego",
  stakes: [
    "Plaza: ",
    "Ascenso",
    "Descenso: ",
    "(repesca por la permanencia)",
    "Descenso",
    "fase de grupos",
    "fase de liga",
    "fase previa",
    "eliminatorias",
  ],

  absencesTitle: "Bajas recientes",
  absences: {
    "achilles tendon injury": "Lesión en el tendón de Aquiles",
    "ankle injury": "Lesión de tobillo",
    "back injury": "Lesión de espalda",
    "broken leg": "Fractura en la pierna",
    "calf injury": "Lesión de gemelo",
    "coach's decision": "Decisión del entrenador",
    concussion: "Conmoción cerebral",
    "foot injury": "Lesión en el pie",
    "groin injury": "Lesión en la ingle",
    hamstring: "Lesión en los isquiotibiales",
    "hamstring injury": "Lesión en los isquiotibiales",
    "hip injury": "Lesión de cadera",
    illness: "Enfermedad",
    inactive: "Fuera de la lista",
    injury: "Lesión",
    "knee injury": "Lesión de rodilla",
    knock: "Golpe",
    "missing fixture": "Fuera del partido",
    "muscle injury": "Lesión muscular",
    questionable: "Duda",
    "red card": "Tarjeta roja",
    "shoulder injury": "Lesión de hombro",
    suspended: "Sancionado",
    "thigh injury": "Lesión en el muslo",
    "yellow cards": "Sancionado por tarjetas amarillas",
  },

  faqTitle: "Preguntas frecuentes",
  faq: {
    leader: {
      q: "¿Quién lidera la {league} {season}?",
      a: "{team}, con {points} puntos en {played} partidos.",
    },
    scorer: {
      q: "¿Quién es el máximo goleador de la {league}?",
      a: "{name} ({team}), con {goals} goles.",
    },
    assists: {
      q: "¿Quién tiene más asistencias en la {league}?",
      a: "{name} ({team}), con {assists} asistencias.",
    },
    play: {
      q: "¿Puedo dirigir un club de la {league} en el juego?",
      a: "Sí. Todos los clubes de la {league} están en Pro Football Manager 3D, gratis en el navegador, con plantillas reales.",
    },
  },

  beat: "¿Puedes hacerlo mejor que {team}?",
  build: "Arma tu equipo en esta liga.",
  free: "Gratis, directo en el navegador, con plantillas reales.",
  takeOver: "Dirigir un club",
  otherTables: "Otras clasificaciones",
  leagueTable: "Clasificación {league}",

  unknownTitle: "Liga no encontrada",
  failedTitle: "No fue posible cargar la clasificación",
  failedHint: "Inténtalo de nuevo en unos instantes.",
  backToTables: "Volver a las clasificaciones",
};
export default es;
