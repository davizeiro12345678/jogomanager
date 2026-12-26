import type { GuideWords } from "../guide-words";
import { definePage } from "../page-messages";
import shell from "../guide-shell/pt";

/** The rules guide. The marks of a text are read by GuideText, in ../guide-text. */
const words = {
  ...shell,
  title: "Regras do futebol: conceitos básicos e o que a simulação mostra",
  intro:
    "Este guia resume situações comuns de uma partida e separa o que aparece no JogoManager da aplicação completa das Leis do Jogo. A simulação simplifica decisões de arbitragem; para uma regra oficial ou atualizada, consulte a IFAB.",
  updated: "outubro de 2026",

  "tempo.toc": "Tempo de jogo e acréscimos",
  "tempo.title": "1. Tempo de jogo e acréscimos",
  "tempo.1":
    "A partida é dividida em dois tempos com intervalo. O relógio do jogo também pode mostrar acréscimos; por isso, acompanhe o tempo exibido antes de decidir se acelera, pausa ou encerra a partida.",

  "impedimento.toc": "Impedimento",
  "impedimento.title": "2. Impedimento",
  "impedimento.1":
    "A posição de impedimento é avaliada no momento em que um companheiro toca ou joga a bola: estar adiantado, por si só, não basta; o jogador também precisa participar ativamente do lance segundo a regra. A definição completa inclui situações e exceções que não cabem em uma única frase.",
  "impedimento.2":
    "O simulador registra lances de impedimento a partir do posicionamento e do passe. Use os eventos como leitura do jogo, sem assumir que a simulação cobre cada interpretação de arbitragem prevista nas Leis do Jogo.",

  "faltas.toc": "Faltas e bolas paradas",
  "faltas.title": "3. Faltas e bolas paradas",
  "faltas.1":
    "Contato ilegal, mão na bola e outras infrações podem gerar uma falta e uma bola parada. A decisão concreta depende da situação e da avaliação do árbitro; o simulador representa esse tipo de evento de forma simplificada.",
  "faltas.2":
    "Escanteios também aparecem nas estatísticas da partida. Leia o evento e a situação antes de atribuir o resultado a um único atributo do jogador.",

  "cartoes.toc": "Cartões e expulsões",
  "cartoes.title": "4. Cartões e expulsões",
  "cartoes.1":
    "O amarelo registra uma advertência; dois amarelos para o mesmo jogador na partida podem resultar em expulsão. A carreira também acompanha cartões acumulados para aplicar as suspensões previstas no próprio jogo.",
  "cartoes.2":
    "Confira quem recebeu cartão antes de avançar a rodada e prepare uma alternativa para a posição caso o atleta fique suspenso.",

  "penaltis.toc": "Pênaltis",
  "penaltis.title": "5. Pênaltis",
  "penaltis.1":
    "Uma infração punível dentro da área pode levar a uma cobrança de pênalti segundo as Leis do Jogo. A simulação inclui cobranças e defesas, mas não cobre todas as circunstâncias e procedimentos possíveis de uma partida oficial.",

  "substituicoes.toc": "Substituições",
  "substituicoes.title": "6. Substituições",
  "substituicoes.1":
    "A tela da partida permite usar até cinco substituições e mostra quantas ainda restam. Avalie a função do jogador que sai e a posição de quem entra para não deixar uma lacuna na escalação. As regras de substituição em competições oficiais podem depender do regulamento da competição.",

  "limites.toc": "O que a simulação não substitui",
  "limites.title": "A simulação não substitui o regulamento oficial",
  "limites.1":
    "O JogoManager é um jogo de gestão e simulação. Ele simplifica a arbitragem e não usa VAR para rever lances. Uma partida oficial também segue o regulamento da competição, que pode definir detalhes adicionais para substituições, desempates, prorrogação e pênaltis.",
  "limites.2":
    "Para estudar a regra completa, consulte a publicação atual das [Leis do Jogo da IFAB](https://www.theifab.com/laws-of-the-game-documents/). A página oficial oferece edições em vários idiomas, incluindo português brasileiro.",

  "faq.1.q": "O jogo segue as regras oficiais da IFAB?",
  "faq.1.a":
    "O jogo modela situações como impedimentos, faltas, cartões e substituições, mas não reproduz integralmente as Leis do Jogo nem todos os procedimentos de arbitragem. Consulte a IFAB para uma decisão oficial.",
  "faq.2.q": "Quantas substituições posso fazer?",
  "faq.2.a":
    "A interface da partida permite até cinco substituições. Depois de usar as cinco, o controle fica indisponível.",
  "faq.3.q": "Como funcionam os cartões ao longo da temporada?",
  "faq.3.a":
    "Na simulação, dois amarelos na partida resultam em expulsão. Amarelos também contam na carreira e podem gerar suspensão conforme os limites do jogo.",
  "faq.4.q": "O jogo tem VAR?",
  "faq.4.a":
    "Não. A simulação atual não apresenta revisão de lances por VAR. Os eventos e o placar mostram as decisões produzidas pelo modelo da partida.",
};
export type Words = GuideWords<keyof typeof words>;
export default definePage<Words>({
  id: "guide-regras",
  pt: words,
  load: {
    en: () => import("./guide-regras.en"),
    es: () => import("./guide-regras.es"),
  },
});
