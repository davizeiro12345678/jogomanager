import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Perfil do treinador",
  unread: "Não deu para abrir a sua carreira",
  unreadHint: "Nada foi apagado. Confira a internet e tente de novo.",
  retry: "Tentar de novo",
  empty: "Você ainda não tem um treinador",
  emptyHint: "Crie um para começar a somar jogos, títulos e conquistas.",

  where: "{club}, temporada {season}, rodada {round}",
  noClub: "Sem clube",
  about: "{age} anos, reputação {reputation} de 5",
  games: "Jogos",
  wins: "Vitórias",
  draws: "Empates",
  losses: "Derrotas",
  winRate: "Jogos vencidos",
  goalsFor: "Gols marcados",
  goalsAgainst: "Gols sofridos",
  trophies: "Troféus",
  lastGames: "Jogos, vitórias e gols contam as últimas {n} partidas.",

  progress: "Próximas metas",
  progressRow: "{label}: {value} de {target}",

  board: "Diretoria e torcida",
  approval: "Confiança da diretoria",
  fans: "Aprovação da torcida",
  pressure: "Pressão",
  budget: "Caixa atual: {money}",

  clubs: "Clubes comandados",
  since: "Desde a temporada {from}",
  period: "Temporadas {from} a {to}",
  hired: "Contratado",
  left: "Saiu do clube",
  resigned: "Pediu demissão",
  sacked: "Demitido",

  achievements: "Conquistas",
  achievementCount: "Ver todas: {n} de {total}",
  noAchievements: "Nenhuma conquista ainda",
  noAchievementsHint: "Dispute a primeira partida para começar.",
  trophyRow: "{name}, temporada {season}",
  noTrophies: "Nenhum troféu ainda",
  noTrophiesHint: "O primeiro título aparece aqui.",

  copy: "Cópia da carreira",
  copyHint:
    "Baixe uma cópia para guardar ou levar a outro aparelho. Abrir uma cópia substitui a carreira atual.",
  export: "Baixar cópia",
  import: "Abrir cópia",
  importAsk: "Trocar a carreira aberta por esta cópia?",
  importWhat:
    "{name}, {club}. Temporada {season}, rodada {round}. A carreira de agora sai deste aparelho.",
  importYes: "Trocar pela cópia",
  importNo: "Ficar com a atual",
  importOld:
    "Nada mudou. Esta cópia é mais antiga que a carreira guardada na sua conta, e a conta fica com a mais avançada.",
  ok_exported: "Cópia da carreira baixada.",
  ok_imported: "Carreira aberta e salva neste aparelho.",
  importBusy: "A carreira atual ainda está sendo salva. Tente abrir a cópia de novo em instantes.",
  err_import: "Não foi possível abrir este arquivo. Escolha uma cópia de carreira baixada do jogo.",
  settings: "Gráficos, narração e legendas ficam nos controles da partida.",
  openMatch: "Abrir partida",
  visual: "Estilo visual",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Manager profile",
    unread: "Your career could not be opened",
    unreadHint: "Nothing was deleted. Check your connection and try again.",
    retry: "Try again",
    empty: "You do not have a manager yet",
    emptyHint: "Create one to start adding up games, titles and achievements.",

    where: "{club}, season {season}, round {round}",
    noClub: "No club",
    about: "Age {age}, reputation {reputation} out of 5",
    games: "Games",
    wins: "Wins",
    draws: "Draws",
    losses: "Losses",
    winRate: "Games won",
    goalsFor: "Goals scored",
    goalsAgainst: "Goals conceded",
    trophies: "Trophies",
    lastGames: "Matches, wins and goals cover the last {n} games.",

    progress: "Next goals",
    progressRow: "{label}: {value} of {target}",

    board: "Board and fans",
    approval: "Board confidence",
    fans: "Fan approval",
    pressure: "Pressure",
    budget: "Current funds: {money}",

    clubs: "Clubs managed",
    since: "Since season {from}",
    period: "Seasons {from} to {to}",
    hired: "Hired",
    left: "Left the club",
    resigned: "Resigned",
    sacked: "Sacked",

    achievements: "Achievements",
    achievementCount: "See all: {n} of {total}",
    noAchievements: "No achievements yet",
    noAchievementsHint: "Play the first match to get started.",
    trophyRow: "{name}, season {season}",
    noTrophies: "No trophies yet",
    noTrophiesHint: "The first title appears here.",

    copy: "Career copy",
    copyHint:
      "Download a copy to keep or to take to another device. Opening a copy replaces the current career.",
    export: "Download copy",
    import: "Open copy",
    importAsk: "Replace the open career with this copy?",
    importWhat:
      "{name}, {club}. Season {season}, round {round}. The current career leaves this device.",
    importYes: "Use the copy",
    importNo: "Keep the current one",
    importOld:
      "Nothing changed. This copy is older than the career in your account, and the account keeps the one that went further.",
    ok_exported: "Career copy downloaded.",
    ok_imported: "Career opened and saved on this device.",
    importBusy: "The current career is still being saved. Try opening the copy again in a moment.",
    err_import: "This file could not be opened. Choose a career copy downloaded from the game.",
    settings: "Graphics, commentary and captions are in the match controls.",
    openMatch: "Open a match",
    visual: "Visual style",
  },
  es: {
    title: "Perfil del entrenador",
    unread: "No se pudo abrir tu carrera",
    unreadHint: "No se borró nada. Revisa la conexión e inténtalo de nuevo.",
    retry: "Intentar de nuevo",
    empty: "Todavía no tienes un entrenador",
    emptyHint: "Crea uno para empezar a sumar partidos, títulos y logros.",

    where: "{club}, temporada {season}, jornada {round}",
    noClub: "Sin club",
    about: "{age} años, reputación {reputation} de 5",
    games: "Partidos",
    wins: "Victorias",
    draws: "Empates",
    losses: "Derrotas",
    winRate: "Partidos ganados",
    goalsFor: "Goles marcados",
    goalsAgainst: "Goles recibidos",
    trophies: "Trofeos",
    lastGames: "Partidos, victorias y goles cuentan los últimos {n} encuentros.",

    progress: "Próximas metas",
    progressRow: "{label}: {value} de {target}",

    board: "Directiva y afición",
    approval: "Confianza de la directiva",
    fans: "Aprobación de la afición",
    pressure: "Presión",
    budget: "Caja actual: {money}",

    clubs: "Clubes dirigidos",
    since: "Desde la temporada {from}",
    period: "Temporadas {from} a {to}",
    hired: "Contratado",
    left: "Dejó el club",
    resigned: "Renunció",
    sacked: "Despedido",

    achievements: "Logros",
    achievementCount: "Ver todos: {n} de {total}",
    noAchievements: "Todavía no hay logros",
    noAchievementsHint: "Juega el primer partido para empezar.",
    trophyRow: "{name}, temporada {season}",
    noTrophies: "Todavía no hay trofeos",
    noTrophiesHint: "El primer título aparece aquí.",

    copy: "Copia de la carrera",
    copyHint:
      "Descarga una copia para guardarla o llevarla a otro dispositivo. Abrir una copia reemplaza la carrera actual.",
    export: "Descargar copia",
    import: "Abrir copia",
    importAsk: "¿Cambiar la carrera abierta por esta copia?",
    importWhat:
      "{name}, {club}. Temporada {season}, jornada {round}. La carrera actual sale de este dispositivo.",
    importYes: "Usar la copia",
    importNo: "Quedarse con la actual",
    importOld:
      "Nada cambió. Esta copia es más antigua que la carrera guardada en tu cuenta, y la cuenta conserva la más avanzada.",
    ok_exported: "Copia de la carrera descargada.",
    ok_imported: "Carrera abierta y guardada en este dispositivo.",
    importBusy:
      "La carrera actual todavía se está guardando. Intenta abrir la copia de nuevo en un momento.",
    err_import: "No se pudo abrir este archivo. Elige una copia de carrera descargada del juego.",
    settings: "Los gráficos, la narración y los subtítulos están en los controles del partido.",
    openMatch: "Abrir partido",
    visual: "Estilo visual",
  },
};

export type ProfileText = Readonly<Record<keyof typeof pt, string>>;
export const profileMessages = (lang: Lang): ProfileText => featureMessages(lang, messages);
