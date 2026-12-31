import type { GuideWords } from "../guide-words";
import { definePage } from "../page-messages";
import shell from "../guide-shell/pt";

const words = {
  ...shell,
  title: "Como analisar uma partida pelas estatísticas",
  intro:
    "O placar responde quem venceu; o relatório ajuda a entender como a partida se desenvolveu. Este roteiro explica os números mostrados durante o jogo no JogoManager e como usá-los para testar uma decisão tática sem tirar conclusões de um único resultado.",
  updated: "outubro de 2026",

  "pergunta.toc": "Comece pela pergunta, não pelo placar",
  "pergunta.title": "Comece pela pergunta, não pelo placar",
  "pergunta.1":
    "Antes de abrir as estatísticas, escolha o que quer entender: por que a equipe criou pouco, por onde sofreu perigo ou se conseguiu levar a bola até o ataque. A pergunta define quais indicadores importam. Sem ela, é fácil destacar o número mais alto e ignorar o problema da partida.",
  "pergunta.steps.1":
    "**Resultado:** registre o placar e o adversário, sem usá-los como única medida de desempenho.",
  "pergunta.steps.2": "**Processo:** compare posse, chutes, chutes no gol, xG e passes completos.",
  "pergunta.steps.3":
    "**Contexto:** releia os eventos, a formação, a condição do elenco e os cartões antes de decidir o que mudar.",
  "pergunta.after.1":
    "O painel de estatísticas pode ser aberto durante a partida. Os números descrevem a simulação do JogoManager; não são dados de rastreamento de uma partida real.",

  "metricas.toc": "O que cada estatística mostra",
  "metricas.title": "O que cada estatística mostra — e o que não mostra",
  "metrics.caption": "Significado e limites das estatísticas da partida",
  "metrics.head.1": "Indicador",
  "metrics.head.2": "Ajuda a observar",
  "metrics.head.3": "Não conclua apenas isso",
  "metrics.1.1": "Posse",
  "metrics.1.2": "A parcela de tempo em que cada equipe teve a bola durante a simulação.",
  "metrics.1.3": "Não mede por si só território, perigo ou controle do resultado.",
  "metrics.2.1": "Chutes e no gol",
  "metrics.2.2": "O volume de finalizações e quantas exigiram uma defesa ou acertaram a meta.",
  "metrics.2.3":
    "Um chute no gol ainda pode ser uma chance fácil para o goleiro; compare com xG e eventos.",
  "metrics.3.1": "xG",
  "metrics.3.2": "A soma estimada das oportunidades de gol calculada pelo simulador.",
  "metrics.3.3":
    "É uma medida do modelo do jogo, não uma promessa de gols nem uma previsão do próximo placar.",
  "metrics.4.1": "Passes e acerto de passe",
  "metrics.4.2": "Tentativas, passes completos e a porcentagem de acerto da equipe.",
  "metrics.4.3":
    "Um percentual alto pode coexistir com pouca progressão; leia também os lances e as chances criadas.",
  "metrics.5.1": "Escanteios, faltas e cartões",
  "metrics.5.2": "Parte do contexto de pressão, disputas e disciplina que ocorreu na partida.",
  "metrics.5.3":
    "São sinais para investigar, não uma explicação automática para a vitória ou derrota.",
  "metricas.1":
    "Para avaliar a criação, leia chutes, finalizações no gol e xG juntos. Para avaliar a circulação, compare passes completos e o número de oportunidades. Nenhum desses grupos substitui a leitura dos eventos e do momento em que cada lance aconteceu.",

  "diagnostico.toc": "Passe do sinal para um teste",
  "diagnostico.title": "Passe do sinal para um teste tático",
  "diagnostico.1":
    "Uma estatística útil leva a uma pergunta verificável. A tabela sugere um próximo teste, não uma resposta universal: a mesma equipe pode precisar de outro ajuste contra um adversário ou em uma situação diferente.",
  "diagnoses.caption": "Exemplos de diagnóstico de partida e próximos testes",
  "diagnoses.head.1": "Sinal",
  "diagnoses.head.2": "Pergunta de diagnóstico",
  "diagnoses.head.3": "Próximo teste",
  "diagnoses.1.1": "Muita posse e poucas chances",
  "diagnoses.1.2":
    "A equipe consegue levar a bola a uma zona de finalização ou apenas troca passes?",
  "diagnoses.1.3":
    "Revise largura e ritmo como hipóteses separadas. Observe se uma delas abre uma opção de passe ou acelera a chegada ao ataque.",
  "diagnoses.2.1": "Muitos chutes, pouco xG",
  "diagnoses.2.2": "As finalizações surgem de posições pouco favoráveis ou sob pressão?",
  "diagnoses.2.3":
    "Confira os eventos e o apoio ao atacante antes de aumentar ainda mais o volume de chutes.",
  "diagnoses.3.1": "xG alto, poucos gols",
  "diagnoses.3.2":
    "A equipe criou oportunidades que podem se repetir ou foi uma única partida atípica?",
  "diagnoses.3.3":
    "Compare mais jogos em contextos parecidos antes de trocar titulares, formação e instruções ao mesmo tempo.",
  "diagnoses.4.1": "Bom acerto de passe e poucos ataques",
  "diagnoses.4.2": "Os passes completados estão levando a equipe para a frente?",
  "diagnoses.4.3":
    "Veja onde os eventos terminam e teste uma alteração de ritmo ou amplitude, mantendo o restante do plano.",
  "diagnoses.5.1": "Muitas faltas ou cartões",
  "diagnoses.5.2": "Em quais lances e minutos a disciplina se tornou um problema?",
  "diagnoses.5.3":
    "Leia a linha do tempo e confira jogadores advertidos. Não atribua todos os cartões a um único ajuste sem observar os lances.",
  "diagnostico.after.1":
    "Se a dificuldade estiver no desenho do time, compare as funções de cada esquema no guia de [táticas e formações](/taticas-e-formacoes). Se estiver preparando o próximo jogo, siga a [rotina de carreira](/guias).",

  "comparar.toc": "Compare partidas com contexto",
  "comparar.title": "Compare partidas com contexto",
  "comparar.1":
    "Anote formação, mentalidade, pressão, amplitude e ritmo junto dos números que está comparando. Registre também o adversário, o mando e qualquer expulsão ou lesão. Uma partida com dez jogadores ou contra uma equipe mais forte não é uma comparação direta com uma escalação completa contra outro adversário.",
  "comparar.list.1": "Escolha um indicador que corresponda à pergunta que você quer responder.",
  "comparar.list.2": "Compare jogos de contexto parecido sempre que possível.",
  "comparar.list.3": "Mude uma instrução por vez e deixe a formação estável durante o teste.",
  "comparar.list.4":
    "Observe se o padrão aparece novamente antes de transformar a exceção em regra.",
  "comparar.after.1":
    "xG e posse são úteis como partes de uma leitura, não como notas finais. Uma diferença pequena pode refletir variação da partida; a repetição de um problema em jogos comparáveis dá uma base melhor para revisar seu plano.",

  "rotina.toc": "Leve a análise para a próxima rodada",
  "rotina.title": "Leve a análise para a próxima rodada",
  "rotina.1":
    "Feche cada revisão com uma frase curta: “Quero testar X porque observei Y; vou comparar Z no próximo jogo”. Por exemplo: “Vou abrir a amplitude porque a equipe teve posse, mas criou poucas oportunidades; vou observar se chegam mais passes ao último terço”. Essa nota ajuda a separar a hipótese do resultado final.",
  "rotina.2":
    "Você pode praticar essa leitura em uma [partida rápida](/partida-rapida). Na carreira, depois de cada rodada, confira disponibilidade e banco com o guia de [gestão entre partidas](/guias).",

  "faq.1.q": "Ter mais posse significa que o time jogou melhor?",
  "faq.1.a":
    "Não necessariamente. Posse mostra quanto tempo a equipe controlou a bola, mas não informa sozinha se avançou, criou chances ou protegeu a própria área.",
  "faq.2.q": "O xG prevê quantos gols minha equipe fará?",
  "faq.2.a":
    "Não. No JogoManager, xG é uma estimativa produzida pelo simulador para as chances da partida. Use para comparar o volume e a qualidade estimada das oportunidades, sem tratar o número como placar garantido.",
  "faq.3.q": "Devo mudar a formação depois de uma derrota?",
  "faq.3.a":
    "Só se os lances e os números apontarem para um problema que a mudança pode resolver. Registre a hipótese e altere uma parte do plano por vez para entender o efeito.",
  "faq.4.q": "Qual estatística devo olhar primeiro?",
  "faq.4.a":
    "Comece pela pergunta da partida. Para entender a criação, compare chutes, chutes no gol e xG; para avaliar circulação, observe passes e acerto de passe junto dos eventos.",
};
export type Words = GuideWords<keyof typeof words>;
export default definePage<Words>({
  id: "guide-analise-de-partida-de-futebol",
  pt: words,
  load: {
    en: () => import("./guide-analise-de-partida-de-futebol.en"),
    es: () => import("./guide-analise-de-partida-de-futebol.es"),
  },
});
