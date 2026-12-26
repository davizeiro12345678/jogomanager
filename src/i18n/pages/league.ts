import { LEAGUE_FAQ } from "@/lib/league-faq";
import { definePage } from "../page-messages";

const pt = {
  standings: "Classificação",
  group: "Grupo {n}",
  groupStandings: "Classificação: {group}",
  updated: "{country} · Atualizado em {date}",
  onThisPage: "Nesta página",
  shortcuts: {
    analise: "Análise",
    artilharia: "Artilharia",
    promessas: "Promessas",
    "casa-fora": "Casa x fora",
    desfalques: "Desfalques",
    faq: "Perguntas",
  },
  play: "Comandar um clube desta liga",
  scoutingGuide: "Guia de scouting",
  emptyTitle: "A classificação ainda não chegou",
  emptyHint: "Os dados desta liga estão sendo atualizados. Volte daqui a algumas horas.",
  allTables: "Ver todas as tabelas",

  position: "Posição",
  club: "Clube",
  /** Points, played, won, drawn, lost, goals for, goals against, goal difference. */
  columns: [
    { short: "P", name: "Pontos" },
    { short: "J", name: "Jogos" },
    { short: "V", name: "Vitórias" },
    { short: "E", name: "Empates" },
    { short: "D", name: "Derrotas" },
    { short: "GP", name: "Gols marcados" },
    { short: "GC", name: "Gols sofridos" },
    { short: "SG", name: "Saldo de gols" },
  ],
  form: "Forma",
  formHint: "Forma: últimos cinco jogos",
  results: {
    W: { short: "V", name: "vitória" },
    D: { short: "E", name: "empate" },
    L: { short: "D", name: "derrota" },
  },
  swipe: "Deslize a tabela para o lado para ver mais números.",

  analysisTitle: "Análise da temporada",
  leadLevel:
    "<b>{team}</b> lidera com {points} pontos em {played} jogos, empatado em pontos com {second}.",
  leadOne:
    "<b>{team}</b> lidera com {points} pontos em {played} jogos, 1 ponto à frente de {second}.",
  leadMany:
    "<b>{team}</b> lidera com {points} pontos em {played} jogos, {gap} pontos à frente de {second}.",
  groupLevel:
    "<b>{team}</b> lidera o grupo 1 com {points} pontos em {played} jogos, empatado em pontos com {second}.",
  groupOne:
    "<b>{team}</b> lidera o grupo 1 com {points} pontos em {played} jogos, 1 ponto à frente de {second}.",
  groupMany:
    "<b>{team}</b> lidera o grupo 1 com {points} pontos em {played} jogos, {gap} pontos à frente de {second}.",
  average: "A média é de {n} gols por partida.",
  bestAttack: "Melhor ataque",
  scored: "{n} gols marcados",
  bestDefence: "Melhor defesa",
  conceded: "{n} gols sofridos",
  bestHome: "Mais forte em casa",
  bestAway: "Melhor visitante",
  record: "{win} V, {draw} E, {lose} D",
  bestForm:
    "Quem está em melhor fase nas últimas cinco rodadas é <b>{team}</b>: {n} de 15 pontos possíveis. No jogo, um time em boa fase costuma ter moral alta. Vale reforçar o meio-campo para manter a sequência.",
  chooseTitle: "Que clube escolher na sua carreira?",
  choose:
    "Quer cobrança por título desde a primeira rodada? Assuma {leader}. Prefere um desafio de reconstrução? Clubes da metade de baixo da tabela, como {low}, pedem boas contratações e paciência da diretoria.",

  scorer: "O artilheiro é <b>{name}</b> ({team}), com {goals} gols em {apps} jogos.",
  scorerAverage:
    "O artilheiro é <b>{name}</b> ({team}), com {goals} gols em {apps} jogos, média de {average} por partida.",
  scorerMinutes:
    "O artilheiro é <b>{name}</b> ({team}), com {goals} gols em {apps} jogos, média de {average} por partida e um gol a cada {minutes} minutos.",
  assister: "Quem mais dá passes para gol é {name} ({team}), com {n} assistências.",
  scorersTitle: "Artilharia",
  assistersTitle: "Líderes de assistências",
  age: "{n} anos",
  goals: "{n} gols",
  assists: "{n} assistências",
  matches: "{n} jogos",

  prospectsTitle: "Promessas para contratar no modo carreira",
  prospects:
    "Jogadores de até 23 anos que já aparecem entre os melhores da temporada. No jogo, atletas jovens evoluem com treino e minutos em campo. Contratar cedo costuma custar menos do que esperar o preço subir.",
  prospect: "Gols: {goals} · Assistências: {assists}",
  prospectRated: "Gols: {goals} · Assistências: {assists} · Nota: {rating}",

  venueTitle: "Casa x fora: quem depende do mando",
  strongHome: "Fortes só em casa",
  strongAway: "Rendem bem fora",
  venuePoints: "Pontos por jogo em casa: {home} · fora: {away}",
  venueTip:
    "No jogo, contra um time que depende da própria torcida, feche o meio-campo quando a partida for na casa dele e pressione no campo de ataque quando ele visitar o seu estádio.",

  stakesTitle: "O que está em jogo",
  /** The data source says it in English; see `ZONE_PARTS` for the order. */
  stakes: [
    "Vaga: ",
    "Acesso",
    "Rebaixamento: ",
    "(repescagem contra o rebaixamento)",
    "Rebaixamento",
    "fase de grupos",
    "fase de liga",
    "fase preliminar",
    "mata-mata",
  ],

  absencesTitle: "Desfalques recentes",
  /** Reasons as the data source writes them; one that is not here is shown as it came. */
  absences: {
    "achilles tendon injury": "Lesão no tendão de Aquiles",
    "ankle injury": "Lesão no tornozelo",
    "back injury": "Lesão nas costas",
    "broken leg": "Fratura na perna",
    "calf injury": "Lesão na panturrilha",
    "coach's decision": "Decisão do técnico",
    concussion: "Concussão",
    "foot injury": "Lesão no pé",
    "groin injury": "Lesão na virilha",
    hamstring: "Lesão na coxa",
    "hamstring injury": "Lesão na coxa",
    "hip injury": "Lesão no quadril",
    illness: "Doença",
    inactive: "Fora da lista",
    injury: "Lesão",
    "knee injury": "Lesão no joelho",
    knock: "Pancada",
    "missing fixture": "Fora do jogo",
    "muscle injury": "Lesão muscular",
    questionable: "Dúvida",
    "red card": "Cartão vermelho",
    "shoulder injury": "Lesão no ombro",
    suspended: "Suspenso",
    "thigh injury": "Lesão na coxa",
    "yellow cards": "Suspenso por cartões amarelos",
  },

  faqTitle: "Perguntas frequentes",
  faq: LEAGUE_FAQ,

  beat: "Consegue fazer melhor que {team}?",
  build: "Monte seu time nesta liga.",
  free: "Grátis, direto no navegador, com elencos reais.",
  takeOver: "Assumir um clube",
  otherTables: "Outras tabelas",
  leagueTable: "Tabela {league}",

  unknownTitle: "Liga não encontrada",
  failedTitle: "Não foi possível carregar a tabela",
  failedHint: "Tente novamente em alguns instantes.",
  backToTables: "Voltar às tabelas",
};

export type LeagueWords = typeof pt;
export const leagueMessages = definePage<LeagueWords>({
  id: "league",
  pt,
  load: { en: () => import("./league.en"), es: () => import("./league.es") },
});
