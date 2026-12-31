import { definePage } from "../page-messages";

const pt = {
  title: "Sobre o Pro Football Manager 3D",
  intro:
    "Um jogo de técnico de futebol feito para ser aberto e jogado na hora: escolha o clube, monte o time e viva a temporada inteira com as partidas acontecendo em 3D na sua frente.",
  start: "Começar carreira",
  guides: "Ler os guias",
  blocks: [
    {
      title: "O que é o jogo",
      body: "Um jogo de técnico de futebol que roda direto no navegador, sem instalar nada. Você assume um clube, escolhe a escalação e a tática, negocia contratações e acompanha cada partida em 3D, com narração, torcida e placar ao vivo.",
    },
    {
      title: "A carreira de técnico",
      body: "Cada temporada tem liga, copa, orçamento, salários, pressão da diretoria e humor da torcida. Ganhar títulos abre portas em clubes maiores; sequências ruins podem custar o emprego. O calendário avança dia a dia, com treinos, lesões e transferências.",
    },
    {
      title: "Partidas em 3D",
      body: "O estádio, o gramado, as arquibancadas e os jogadores são gerados pelo próprio jogo, com clima, horário e desgaste do campo. A qualidade se ajusta sozinha ao aparelho, então roda bem tanto no computador quanto no celular.",
    },
    {
      title: "Grátis e sem obrigação de pagar",
      body: "Dá para jogar uma carreira inteira sem gastar nada. As compras da loja são só atalhos: moedas, relatórios de olheiro e impulsos de treino. Nada disso é necessário para ganhar títulos.",
    },
    {
      title: "Seu progresso fica salvo",
      body: "Com conta, a carreira é guardada na nuvem e volta em qualquer aparelho. Sem internet, o jogo continua funcionando no próprio navegador e sincroniza assim que a conexão volta.",
    },
    {
      title: "Em português e em mais de 20 idiomas",
      body: "O jogo nasceu em português do Brasil, com clubes e competições brasileiras, e pode ser jogado em dezenas de outros idiomas. Nomes, escudos e uniformes podem ser editados por você no modo editor.",
    },
  ],
  makerTitle: "Quem faz o jogo",
  maker:
    "O Pro Football Manager 3D é criado e mantido por <b>{name}</b>, criador e desenvolvedor. Bastidores, novidades e vídeos das partidas saem no canal do YouTube.",
  channel: "Canal {channel}",
  creator: "Sobre o criador",
  firstTitle: "Do primeiro teste ao seu projeto de clube",
  first:
    "Experimente uma partida rápida para conhecer o jogo. Na carreira, comece com uma escalação equilibrada, confira o orçamento antes de contratar e mantenha uma cópia exportada do progresso. Os guias ajudam a aprofundar cada decisão; a comunidade é um espaço para compartilhar o que você aprendeu.",
  modeTitle: "Qual modo combina com o seu objetivo?",
  careerTitle: "Quero construir uma equipe por várias temporadas",
  career:
    "Comece pela carreira de treinador: compare elenco, calendário e orçamento; defina metas e reveja as decisões depois das partidas. O catálogo de clubes e campeonatos pode mudar conforme a versão e os dados disponíveis. <a>Entenda a carreira</a>.",
  matchTitle: "Quero experimentar o simulador primeiro",
  match:
    "Na <a>partida rápida</a>, teste esquemas e observe os movimentos em campo antes de iniciar uma temporada longa. Para avaliar desempenho, compare no mesmo aparelho e nas mesmas configurações gráficas.",
  dataTitle: "Onde conferir os dados realmente disponíveis?",
  data: "Consulte as <a>tabelas e ligas</a> e a seleção de clube dentro do jogo. Um registro no banco de dados não significa necessariamente que a equipe esteja jogável com elenco completo em todos os modos.",
};

export type AboutWords = typeof pt;
export const aboutMessages = definePage<AboutWords>({
  id: "about",
  pt,
  load: { en: () => import("./about.en"), es: () => import("./about.es") },
});
