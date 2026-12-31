import { definePage } from "../page-messages";

const pt = {
  brandLink: "jogomanager — início",
  brandAlt: "jogomanager — Da várzea à final, cada decisão é sua",
  mainNav: "Navegação principal",
  mobileNav: "Navegação no celular",
  openMenu: "Abrir menu",
  closeMenu: "Fechar menu",
  modesLink: "Modos de jogo",
  careers: "Minhas carreiras",
  guides: "Guias",
  coachGuides: "Guias do treinador",
  community: "Comunidade",
  signIn: "Entrar",
  signInAccount: "Entrar na conta",
  navResume: "Continuar carreira",
  navStart: "Começar a jogar",

  about: "Pro Football Manager 3D: jogo de gestão de futebol. ",
  heroTop: "SEU CLUBE.",
  heroBottom: "SUA HISTÓRIA.",
  heroText:
    "Do primeiro treino ao último apito, você está no comando. Monte o time, viva a temporada e veja suas decisões ganharem vida em 3D.",
  heroResume: "Continuar minha carreira",
  heroStart: "Criar minha carreira",
  tryMatch: "Experimentar uma partida",
  notes: ["Grátis para começar", "Direto no navegador", "Sem cadastro inicial"],
  numbers: "O jogo em números",
  stats: [
    { name: "Clubes", value: "24 mil+" },
    { name: "Jogadores reais", value: "200 mil" },
    { name: "Ligas", value: "1.900" },
  ],
  resume: "Temporada {season} · rodada {round}",
  resumeHome: "Temporada {season} · rodada {round} · em casa contra {opponent}",
  resumeAway: "Temporada {season} · rodada {round} · fora contra {opponent}",
  nextMatch: "Jogar o próximo jogo",

  modesTitle: "Quatro jeitos de jogar futebol como técnico",
  modes: [
    {
      title: "Carreira de técnico",
      text: "Crie seu treinador, escolha um clube e conduza a temporada inteira: escalação, treinos, contratações, metas da diretoria e orçamento. O resultado de uma rodada muda o elenco que você terá na seguinte.",
      cta: "Assumir um clube",
    },
    {
      title: "Partida rápida em 3D",
      text: "Escolha dois clubes e assista ao confronto no estádio 3D, com narração, câmeras de transmissão e estatísticas ao vivo.",
      cta: "Jogar uma partida",
    },
    {
      title: "Carreira de jogador",
      text: "Comece como um atleta jovem, defina posição e estilo e evolua com minutos em campo, treinos e propostas de outros clubes.",
      cta: "Criar meu atleta",
    },
    {
      title: "Desafio 1x1 com amigos",
      text: "Crie uma sala, envie o código para um amigo e disputem a mesma partida. O resultado é calculado pelo servidor.",
      cta: "Abrir multiplayer",
    },
  ],

  decisionsTitle: "O futebol começa\nantes da bola rolar.",
  decisions: [
    {
      title: "Prepare o elenco",
      text: "Confira condição física, suspensões e banco antes de escalar. Distribua os minutos para chegar inteiro à próxima rodada.",
      cta: "Preparar minha primeira temporada",
    },
    {
      title: "Dê uma identidade ao time",
      text: "Escolha formação, mentalidade e pressão. Observe o adversário e ajuste o plano durante a partida.",
      cta: "Entender as táticas",
    },
    {
      title: "Contrate com um plano",
      text: "Leia os relatórios dos olheiros e compare posição, potencial, taxa, luvas e salário semanal antes de negociar.",
      cta: "Planejar scouting e contratações",
    },
    {
      title: "Construa uma carreira",
      text: "Acompanhe orçamento, metas da diretoria e resultados da temporada. Exporte uma cópia da carreira antes de grandes alterações.",
      cta: "Organizar as finanças",
    },
  ],
  board: {
    label: "Prévia das formações",
    picture: "Onze jogadores na formação {formation}",
    choose: "Experimentar formação",
    caption: "Mude o desenho. Imagine a próxima jogada.",
  },

  stepsTitle: "Sua primeira temporada em quatro passos",
  steps: [
    {
      title: "Escolha o desafio",
      text: "Assuma um favorito ao título ou um clube pequeno que precisa subir de divisão.",
    },
    {
      title: "Monte o elenco",
      text: "Compare condição física, posição e potencial; use olheiros antes de gastar o orçamento.",
    },
    {
      title: "Defina a tática",
      text: "Formação, mentalidade, pressão e substituições. Mude uma coisa por vez e observe o efeito.",
    },
    {
      title: "Assista e ajuste",
      text: "A partida roda em 3D. No intervalo, corrija o plano a partir do que aconteceu em campo.",
    },
  ],
  stepsStart: "Começar minha história",

  leagues: {
    title: "Escolha um líder ou assuma a reconstrução.",
    level: "Empate na ponta · {goals} gols/jogo",
    ahead: "{gap} pts de vantagem · {goals} gols/jogo",
    all: "Ver todas as tabelas",
  },

  otherNav: "Outras formas de jogar",
  yourWay: "Jogue do seu jeito",
  ownClub: "Criar meu próprio clube",
  offline: "Jogar offline",
  graphics: "Ajustar gráficos e câmeras",
  playerGuide: "Como funciona a carreira de jogador",

  finalTitle: "A próxima decisão\né sua.",
  finalResume: "Voltar ao meu clube",
  finalStart: "Assumir meu primeiro clube",
  finalNote: "Você pode começar como convidado.\n<a>Entre na conta</a> quando quiser usar a nuvem.",
};

export type HomeWords = typeof pt;
export const homeMessages = definePage<HomeWords>({
  id: "home",
  pt,
  load: { en: () => import("./home.en"), es: () => import("./home.es") },
});
