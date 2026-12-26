import { definePage } from "../page-messages";

const pt = {
  whatTitle: "Um jogo de técnico de futebol grátis, direto no navegador",
  what: [
    "No jogomanager você não controla o jogador com o polegar: você é o técnico. Escolhe quem joga, como o time se posiciona, quem contratar e quando poupar um atleta cansado. Depois assiste às suas decisões ganharem forma numa partida em 3D, lance a lance, com narração em português.",
    "É um jogo grátis de futebol que abre no celular ou no computador sem instalar nada e sem cadastro obrigatório. A carreira fica salva no próprio aparelho e continua funcionando sem internet; com uma conta, você também pode guardar uma cópia na nuvem. A loja é opcional.",
  ],
  realTitle: "Futebol real como ponto de partida",
  real: "O catálogo reúne clubes e ligas de vários países, do Brasileirão às ligas europeias, americanas e asiáticas. Fora do jogo, as <tables>tabelas de classificação</tables> mostram a temporada atual de campeonatos como a <brasileirao>Série A do Brasileirão</brasileirao> e a <premier>Premier League</premier>, com artilharia, forma recente e desempenho em casa e fora. É uma boa forma de escolher o clube que você quer comandar.",
  compare:
    "Quer comparar com outros jogos de manager? O <compare>comparativo</compare> mostra onde o jogomanager se sai melhor e onde os simuladores de PC vão mais fundo. Para aprender a jogar, comece pelo guia de <formations>formações</formations> e pelo <glossary>glossário tático</glossary>.",
  faqTitle: "Antes do primeiro apito",
  faq: [
    {
      q: "Preciso criar uma conta para começar?",
      a: "Você pode jogar como convidado. A carreira fica neste navegador; uma conta permite usar os recursos de nuvem quando a conexão está disponível.",
    },
    {
      q: "Como encontro outros jogadores?",
      a: "Entre pelo convite do Discord nesta página e combine uma partida. Compartilhe o código da sala apenas com quem você quer convidar.",
    },
    {
      q: "Como protejo minha carreira?",
      a: "Exporte uma cópia no editor e confira a sincronização antes de trocar de aparelho ou limpar os dados do navegador.",
    },
    {
      q: "O catálogo de clubes é igual às equipes jogáveis?",
      a: "Não necessariamente. O catálogo pode incluir registros informativos; confira na seleção de clube as opções de carreira disponíveis nesta versão.",
    },
    {
      q: "O 3D funciona do mesmo jeito em qualquer celular?",
      a: "O jogo adapta a qualidade conforme o hardware. Para comparar fluidez, teste no mesmo aparelho e navegador, com o mesmo nível gráfico.",
    },
    {
      q: "Onde aprendo a jogar melhor?",
      a: "Os guias explicam escalação, táticas, scouting e finanças. Comece por uma partida rápida e aplique uma mudança por vez.",
    },
  ],
  allQuestions: "Ver todas as perguntas",
};

export type HomeDetailsWords = typeof pt;
export const homeDetailsMessages = definePage<HomeDetailsWords>({
  id: "home-details",
  pt,
  load: { en: () => import("./home-details.en"), es: () => import("./home-details.es") },
});
