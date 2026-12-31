import type { GuideWords } from "../guide-words";
import { definePage } from "../page-messages";
import shell from "../guide-shell/pt";

const words = {
  ...shell,
  title: "Glossário do futebol e dos jogos de manager",
  intro:
    "Os termos que aparecem nas telas do jogo e nas transmissões, explicados em uma linha — e, logo abaixo, como cada grupo de conceitos muda as suas decisões dentro de campo.",
  updated: "outubro de 2026",

  "terms.1.name": "Bloco baixo",
  "terms.1.means": "Time inteiro recuado perto da própria área, esperando o erro do adversário.",
  "terms.2.name": "Bloco alto",
  "terms.2.means": "Linha defensiva adiantada para sufocar a saída de bola do rival.",
  "terms.3.name": "Gegenpressing",
  "terms.3.means": "Pressionar imediatamente após perder a bola, antes que o adversário organize.",
  "terms.4.name": "Transição",
  "terms.4.means": "O momento entre perder e recuperar a bola — onde a maioria dos gols nasce.",
  "terms.5.name": "Falso 9",
  "terms.5.means": "Centroavante que recua para o meio, puxando o zagueiro e abrindo espaço.",
  "terms.6.name": "Ala",
  "terms.6.means":
    "Jogador de lado do campo em esquemas de três zagueiros; ataca e defende a faixa inteira.",
  "terms.7.name": "Volante de contenção",
  "terms.7.means": "Meia defensivo que protege a zaga e distribui bolas curtas.",
  "terms.8.name": "Amplitude",
  "terms.8.means": "Quanto o time se abre no campo; mais amplitude estica a defesa rival.",
  "terms.9.name": "Compactação",
  "terms.9.means": "Distância entre a linha de defesa e a de ataque; time compacto sofre menos.",
  "terms.10.name": "Marcação por zona",
  "terms.10.means": "Cada jogador cobre um espaço, não um adversário específico.",
  "terms.11.name": "Marcação individual",
  "terms.11.means": "Cada defensor persegue um atacante determinado.",
  "terms.12.name": "Linha de impedimento",
  "terms.12.means": "Altura da última linha defensiva usada para deixar o rival em impedimento.",
  "terms.13.name": "Posse útil",
  "terms.13.means": "Posse de bola que gera finalização, não apenas troca de passes atrás.",
  "terms.14.name": "xG",
  "terms.14.means": "Gols esperados: a qualidade das chances criadas, independente do placar.",
  "terms.15.name": "Overall",
  "terms.15.means": "Nota geral do jogador, resumo dos atributos.",
  "terms.16.name": "Potencial",
  "terms.16.means": "Nota máxima que o jogador pode alcançar com treino e minutos.",
  "terms.17.name": "Condição",
  "terms.17.means": "Estado físico atual; abaixo de 80% o rendimento cai e o risco de lesão sobe.",
  "terms.18.name": "Forma",
  "terms.18.means": "Sequência recente de atuações; forma alta dá bônus em campo.",
  "terms.19.name": "Moral",
  "terms.19.means": "Humor do elenco; moral baixa reduz precisão de passe e vontade de marcar.",
  "terms.20.name": "Entrosamento",
  "terms.20.means": "Tempo de convívio da escalação; muitas contratações de uma vez o derrubam.",
  "terms.21.name": "Cláusula de rescisão",
  "terms.21.means": "Valor que libera o jogador automaticamente se algum clube pagar.",
  "terms.22.name": "Passe livre",
  "terms.22.means": "Jogador com contrato encerrado, contratado sem custo de transferência.",
  "terms.23.name": "Empréstimo",
  "terms.23.means": "Cessão temporária, geralmente para dar minutos a um jovem.",
  "terms.24.name": "Janela de transferências",
  "terms.24.means": "Período em que é permitido comprar e vender.",
  "terms.25.name": "Folha salarial",
  "terms.25.means": "Soma dos salários; o principal custo fixo do clube.",
  "terms.26.name": "Fair play financeiro",
  "terms.26.means": "Regra que limita gastos ao tamanho da receita.",
  "terms.27.name": "Base / categorias de base",
  "terms.27.means": "Time jovem que forma jogadores para o elenco principal.",
  "terms.28.name": "Regen",
  "terms.28.means": "Jovem gerado pelo jogo para repor um veterano aposentado.",
  "terms.29.name": "Olheiro",
  "terms.29.means": "Profissional que observa e relata jogadores de outros clubes.",
  "terms.30.name": "Relatório de scouting",
  "terms.30.means": "Documento com pontos fortes, fracos e potencial estimado.",
  "terms.31.name": "Pré-temporada",
  "terms.31.means": "Período de amistosos para subir condição física antes da estreia.",
  "terms.32.name": "Rodízio",
  "terms.32.means": "Alternar titulares para poupar desgaste em calendário apertado.",
  "terms.33.name": "Calendário apertado",
  "terms.33.means": "Sequência de jogos com menos de três dias de intervalo.",
  "terms.34.name": "Mando de campo",
  "terms.34.means": "Vantagem de jogar em casa: torcida, gramado conhecido e menos viagem.",
  "terms.35.name": "Saldo de gols",
  "terms.35.means":
    "Gols marcados menos sofridos; um dos critérios de desempate. No Brasil, o número de vitórias vem antes.",
  "terms.36.name": "Rebaixamento",
  "terms.36.means": "Queda para a divisão inferior ao terminar nas últimas posições.",
  "terms.37.name": "Playoff",
  "terms.37.means": "Fase eliminatória disputada após a fase de pontos corridos.",
  "terms.38.name": "Mata-mata",
  "terms.38.means": "Confronto eliminatório, muitas vezes em ida e volta.",
  "terms.39.name": "Gol fora de casa",
  "terms.39.means": "Critério de desempate, hoje abolido em várias competições.",
  "terms.40.name": "Prorrogação",
  "terms.40.means": "Trinta minutos extras quando o mata-mata termina empatado.",

  "na-pratica.title": "Do termo à decisão: como usar o glossário na partida",
  "na-pratica.1":
    "Saber o nome de um conceito só ajuda quando você reconhece a situação em campo. Os termos acima se juntam em três decisões que você toma em quase toda partida:",
  "na-pratica.list.1":
    "**Onde recuperar a bola** — bloco alto, pressão e linha defensiva. Contra zagueiros lentos, bloco alto rouba bolas perto do gol rival; contra atacantes rápidos, recue a linha para não oferecer espaço nas costas.",
  "na-pratica.list.2":
    "**Como progredir** — passe em profundidade, inversão de jogo e jogo apoiado. Se o adversário fecha o meio, abra o campo com os laterais; se ele sobe a linha, procure a bola longa.",
  "na-pratica.list.3":
    "**Quanto arriscar** — mentalidade, ritmo e condição física. Ritmo alto o jogo inteiro cobra o preço depois dos 70 minutos; guarde energia quando estiver ganhando.",
  "gestao.title": "Termos de gestão que mais pesam na carreira",
  "gestao.list.1":
    "**Folha salarial**: o custo semanal do elenco. Acima de dois terços da receita, qualquer queda em copa vira prejuízo.",
  "gestao.list.2":
    "**Valor de mercado**: quanto o clube pediria hoje por um jogador. Sobe com idade jovem, boas notas e minutos jogados.",
  "gestao.list.3":
    "**Potencial**: o teto de evolução do atleta. Jovem com potencial alto e pouco jogo é o melhor investimento do mercado.",
  "gestao.list.4":
    "**Moral**: confiança do elenco. Sequência de vitórias acelera a evolução; reserva insatisfeito derruba o vestiário.",
  "gestao.after.1":
    "Para ver esses conceitos com números reais, compare as [tabelas das ligas](/tabelas) e o [guia de scouting](/guia-de-scouting).",
  "faq.1.q": "Preciso decorar todos esses termos?",
  "faq.1.a":
    "Não. Eles aparecem nas telas do jogo; volte aqui quando encontrar um que não conhece.",
  "faq.2.q": "Onde vejo esses conceitos na prática?",
  "faq.2.a":
    "Na tela de táticas e no HUD da partida ao vivo: mentalidade, linha, marcação e condição física estão todos ali.",
};
export type Words = GuideWords<keyof typeof words>;
export default definePage<Words>({
  id: "guide-glossario-do-futebol",
  pt: words,
  load: {
    en: () => import("./guide-glossario-do-futebol.en"),
    es: () => import("./guide-glossario-do-futebol.es"),
  },
});
