import { definePage } from "../page-messages";

const pt = {
  managingTitle: "Contexto das ligas reais para estudar a gestão",
  scoutingTitle: "Contexto das ligas reais para observar jogadores",
  managing:
    "Indicadores importados de {n} ligas nas temporadas informadas abaixo. A média simples dos percentuais de vitórias dos mandantes é {home}; cada liga tem o mesmo peso, independentemente do número de partidas. A maior média de gols nesta amostra é da {top} ({topGoals} gols por jogo) e a menor é da {low} ({lowGoals}). Use esses dados para formular perguntas; sua temporada simulada tem resultados próprios.",
  scouting:
    "Indicadores importados de {n} ligas nas temporadas informadas abaixo. A média simples dos percentuais de vitórias dos mandantes é {home}; cada liga tem o mesmo peso, independentemente do número de partidas. A maior média de gols nesta amostra é da {top} ({topGoals} gols por jogo) e a menor é da {low} ({lowGoals}). Os indicadores ajudam a organizar observações, mas não confirmam potencial, preço ou disponibilidade no modo carreira.",
  caption: "Indicadores reais por liga",
  head: ["Liga", "Gols por jogo", "Vitórias em casa", "Empates", "Vitórias fora", "Líder"],
  leader: "{team} (vantagem de pontos: {gap})",
  place: "{country}, {season}",
  tips: {
    home: "Mandantes vencem {n} dos jogos registrados; compare o mando com a força dos rivais antes de planejar o rodízio.",
    away: "Visitantes vencem {n} dos jogos registrados; o mando sozinho não determina a altura da linha defensiva.",
    draws:
      "{n} de empates nos registros; avalie o valor de um ponto conforme a classificação e a meta da sua carreira.",
    manyGoals:
      "Média de {n} gols por jogo; observe criação e proteção defensiva sem atribuir a média a um único perfil de jogador.",
    fewGoals:
      "Média de {n} gols por jogo; esse dado não mede isoladamente a qualidade da posse ou da finalização.",
    injuries:
      "{n} registros de lesão na cobertura disponível; confira período e abrangência antes de comparar ligas ou definir o tamanho do elenco.",
    plain:
      "{home} de vitórias em casa e {draws} de empates na amostra; use os percentuais como contexto para observar seus próximos adversários.",
    defence:
      "{team} sofreu {n} gols em {played} jogos nos dados disponíveis; avalie os atletas individualmente, pois o desempenho coletivo não garante a qualidade dos reservas.",
    above:
      "{team} está em {rank}º com saldo +{diff}; compare adversários e minutos dos candidatos antes de inferir qualidade ou preço.",
    below:
      "{team} ocupa o {rank}º lugar com saldo {diff}; a posição na tabela não confirma disponibilidade nem desconto no mercado.",
    fitness: "Com {n} lesões registradas, priorize jogadores com histórico físico limpo.",
  },
};

export type LeagueInsightsWords = typeof pt;
export const leagueInsightsMessages = definePage<LeagueInsightsWords>({
  id: "league-insights",
  pt,
  load: { en: () => import("./league-insights.en"), es: () => import("./league-insights.es") },
});
