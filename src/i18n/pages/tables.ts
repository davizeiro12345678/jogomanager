import { definePage } from "../page-messages";

const pt = {
  title: "Tabelas das principais ligas",
  intro:
    "Veja a classificação da temporada atual, quem rende melhor em casa e fora, o melhor ataque, a melhor defesa, os últimos cinco resultados e os jogadores lesionados. Use a tabela para escolher o clube da sua carreira de técnico.",
  men: "Ligas masculinas",
  contentsTitle: "O que cada tabela mostra",
  contents: [
    {
      name: "Classificação completa",
      text: "Pontos, jogos, vitórias, empates, derrotas, gols marcados, gols sofridos e saldo de cada clube.",
    },
    {
      name: "Casa e fora",
      text: "Quem soma muito em casa e pouco fora costuma depender da própria torcida. Leve isso em conta na sua tática.",
    },
    {
      name: "Forma recente",
      text: "Os últimos cinco resultados mostram quem está em alta antes da rodada.",
    },
    {
      name: "Artilharia e assistências",
      text: "Os jogadores que mais decidem no campeonato.",
    },
    {
      name: "Desfalques",
      text: "Atletas lesionados ou suspensos, segundo a fonte dos dados.",
    },
  ],
  careerTitle: "Da tabela real para a sua carreira",
  career:
    "Antes de criar sua carreira de técnico, veja como o clube está de verdade. Um time na parte de baixo da tabela é um desafio de reconstrução. Um líder exige manter o nível com o elenco cansado e a cobrança da diretoria. Os dados vêm de uma fonte esportiva externa e podem chegar com algumas horas de atraso em dia de rodada.",
  start: "Escolher meu clube e começar",
};

export type TablesWords = typeof pt;
export const tablesMessages = definePage<TablesWords>({
  id: "tables",
  pt,
  load: { en: () => import("./tables.en"), es: () => import("./tables.es") },
});
