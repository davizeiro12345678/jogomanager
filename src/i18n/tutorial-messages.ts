import type { TutorialChapterId, TutorialLessonId } from "@/game/career-tutorial";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** `do_` is what to do in a lesson, and `try_` an exercise that some of them have. */
const pt = {
  heading: "Tutorial da carreira",
  intro:
    "Retome de onde parou. O guia reconhece o que você já fez na carreira, e você também pode marcar o que revisou.",
  count: "{n} de {total} lições concluídas",
  split: "Feitas na carreira: {done}. Marcadas por você: {marked}.",
  progress: "Progresso do tutorial",
  next: "Próximo passo",
  go: "Continuar: {title}",
  all: "Você já passou por todas as lições. Reveja qualquer capítulo quando quiser.",
  pending: "Mostrar só as lições pendentes",
  nothing: "Nenhuma lição pendente.",
  proved: "Concluída na carreira",
  marked: "Marcada por você",
  try: "Experimente.",
  open: "Abrir tela",
  openThis: "Abrir tela da lição {title}",
  mark: "Marcar como revisada",
  unmark: "Desmarcar revisão",
  clear: "Limpar marcações",
  faq: "Ver perguntas frequentes",

  chapter_start: "Primeiros passos",
  title_club: "Conheça seu clube",
  do_club: "Confira a meta da diretoria, a próxima partida e o orçamento disponível.",
  title_objectives: "Escolha seu próximo objetivo",
  do_objectives: "Veja os marcos da temporada no painel e escolha o próximo compromisso.",
  chapter_team: "Elenco e tática",
  title_squad: "Monte seus titulares",
  do_squad:
    "Abra a ficha dos jogadores e escolha 11 atletas sem lesão nem suspensão. Reserve opções para o banco.",
  try_squad:
    "Compare a condição física de dois titulares da mesma posição antes de trocar a escalação.",
  title_tactics: "Defina como jogar",
  do_tactics: "Escolha formação, mentalidade e pressão de acordo com os pontos fortes do elenco.",
  try_tactics:
    "Mude apenas uma instrução e observe na partida se ela resolveu o problema que você identificou.",
  chapter_first: "Primeira partida",
  title_prematch: "Prepare o jogo",
  do_prematch: "Confira o adversário e a escalação antes de confirmar a entrada em campo.",
  title_match: "Acompanhe e ajuste",
  do_match:
    "Observe as chances e o desgaste. No intervalo, ajuste a tática; use o banco para substituir jogadores cansados.",
  chapter_season: "Gestão da temporada",
  title_training: "Planeje o treino",
  do_training:
    "Escolha foco e intensidade. Aplique um exercício por rodada e veja quem respondeu melhor.",
  title_scouting: "Encontre reforços",
  do_scouting: "Envie olheiros e compare os relatórios antes de gastar com uma contratação.",
  try_scouting: "Escolha uma posição carente e compare dois alvos com faixas de preço diferentes.",
  title_finances: "Mantenha o clube saudável",
  do_finances: "Compare receita e despesas. Preserve caixa para salários e contratações.",
  title_contracts: "Cuide dos contratos",
  do_contracts:
    "Revise contratos curtos e insatisfação no elenco; confira o efeito e o custo antes de usar um serviço.",
  chapter_market: "Mercado e calendário",
  title_transfers: "Contrate para uma necessidade real",
  do_transfers:
    "Identifique a posição mais fraca. Compare idade, potencial e salário de dois candidatos antes de decidir se vale fazer uma proposta.",
  "title_weekly-budget": "Feche a semana no azul",
  "do_weekly-budget":
    "Abra o extrato após avançar a rodada. Compare bilheteria, salários e outras despesas. Se o saldo caiu, revise o custo do elenco antes da próxima contratação.",
  "title_league-table": "Leia a tabela e ajuste sua meta",
  "do_league-table":
    "Compare sua posição com a meta da diretoria. Confira a diferença em pontos e o saldo de gols antes de decidir se precisa arriscar no próximo jogo.",
  chapter_plan: "Planeje uma temporada inteira",
  "title_cup-ties": "Prepare uma eliminatória",
  "do_cup-ties":
    "Veja a fase da copa e se o confronto será decidido em uma partida ou em ida e volta.",
  "try_cup-ties":
    "Identifique um titular que precisa descansar para chegar inteiro ao próximo jogo.",
  "title_coach-decisions": "Conduza uma decisão de bastidor",
  "do_coach-decisions":
    "Abra a mesa de decisões da carreira e compare o efeito de cada resposta na diretoria, no elenco e na torcida.",
  "try_coach-decisions":
    "Antes de confirmar, identifique quem ganha com a escolha e quem terá de lidar com o custo dela.",
  "title_coach-week": "Faça um plano de trabalho",
  "do_coach-week": "No escritório do treinador, compare os efeitos previstos dos focos da semana.",
  "try_coach-week": "Escolha um foco de acordo com a condição física, a moral e o adversário.",
  "title_board-expectations": "Negocie expectativas com a diretoria",
  "do_board-expectations":
    "Confira aprovação, pressão e a meta da temporada antes de decidir entre resultados imediatos e renovação do elenco.",
  "title_match-review": "Revise o desempenho entre rodadas",
  "do_match-review":
    "Use estatísticas e resultados recentes para descobrir se o problema se repete.",
  "try_match-review":
    "Ordene os jogadores pela forma e olhe jogo a jogo. Escolha um ajuste para testar na rodada seguinte.",
  "title_season-review": "Feche o ciclo da temporada",
  "do_season-review":
    "Compare classificação, histórico e finanças. Defina duas prioridades para a próxima janela.",
} satisfies Record<
  `chapter_${TutorialChapterId}` | `${"title" | "do"}_${TutorialLessonId}`,
  string
> &
  Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    heading: "Career tutorial",
    intro:
      "Pick up where you stopped. The guide knows what you have done in your career, and you can also mark what you reviewed.",
    count: "{n} of {total} lessons done",
    split: "Done in your career: {done}. Marked by you: {marked}.",
    progress: "Tutorial progress",
    next: "Next step",
    go: "Continue: {title}",
    all: "You have been through every lesson. Go back to any chapter when you like.",
    pending: "Show only lessons to do",
    nothing: "No lessons to do.",
    proved: "Done in your career",
    marked: "Marked by you",
    try: "Try it.",
    open: "Open screen",
    openThis: "Open the screen of the lesson {title}",
    mark: "Mark as reviewed",
    unmark: "Remove the mark",
    clear: "Clear marks",
    faq: "See frequent questions",

    chapter_start: "First steps",
    title_club: "Get to know your club",
    do_club: "Check the board's goal, the next match and the budget you have.",
    title_objectives: "Choose your next goal",
    do_objectives: "See the milestones of the season on the hub and choose the next commitment.",
    chapter_team: "Squad and tactics",
    title_squad: "Set your starters",
    do_squad:
      "Open the players' files and choose 11 who are not injured or suspended. Keep options for the bench.",
    try_squad:
      "Compare the fitness of two starters in the same position before you change the lineup.",
    title_tactics: "Decide how to play",
    do_tactics: "Choose formation, mentality and pressing to suit the strengths of the squad.",
    try_tactics:
      "Change one instruction only and watch in the match whether it solved the problem you saw.",
    chapter_first: "First match",
    title_prematch: "Prepare the match",
    do_prematch: "Check the opponent and the lineup before you confirm.",
    title_match: "Follow and adjust",
    do_match:
      "Watch the chances and the tiredness. Adjust the tactics at half time, and use the bench to replace tired players.",
    chapter_season: "Running the season",
    title_training: "Plan the training",
    do_training:
      "Choose the focus and the intensity. Run one drill per round and see who responded best.",
    title_scouting: "Find new players",
    do_scouting: "Send scouts and compare the reports before you spend on a signing.",
    try_scouting: "Choose a weak position and compare two targets at different prices.",
    title_finances: "Keep the club healthy",
    do_finances: "Compare income and costs. Keep cash for wages and signings.",
    title_contracts: "Look after contracts",
    do_contracts:
      "Review short contracts and unhappy players. Check the effect and the cost before you use a service.",
    chapter_market: "Market and calendar",
    title_transfers: "Sign for a real need",
    do_transfers:
      "Find the weakest position. Compare the age, potential and wage of two candidates before you decide on a bid.",
    "title_weekly-budget": "End the week in the black",
    "do_weekly-budget":
      "Open the statement after you play a round. Compare tickets, wages and other costs. If the balance fell, review what the squad costs before the next signing.",
    "title_league-table": "Read the table and adjust your goal",
    "do_league-table":
      "Compare your place with the board's goal. Check the gap in points and the goal difference before you decide to take risks in the next match.",
    chapter_plan: "Plan a whole season",
    "title_cup-ties": "Prepare a cup tie",
    "do_cup-ties": "See the round of the cup and whether the tie is one match or two legs.",
    "try_cup-ties": "Find a starter who needs rest to be fresh for the next match.",
    "title_coach-decisions": "Handle a decision behind the scenes",
    "do_coach-decisions":
      "Open the career's decision desk and compare what each answer does to the board, the squad and the fans.",
    "try_coach-decisions":
      "Before you confirm, name who gains from the choice and who will carry its cost.",
    "title_coach-week": "Make a work plan",
    "do_coach-week":
      "In the coach's office, compare the expected effects of each focus of the week.",
    "try_coach-week": "Choose a focus to suit the fitness, the morale and the opponent.",
    "title_board-expectations": "Settle expectations with the board",
    "do_board-expectations":
      "Check approval, pressure and the season's goal before you choose between results now and renewing the squad.",
    "title_match-review": "Review the performance between rounds",
    "do_match-review":
      "Use statistics and recent results to find out whether the problem repeats itself.",
    "try_match-review":
      "Sort the players by form and look match by match. Choose one adjustment to test in the next round.",
    "title_season-review": "Close the season's cycle",
    "do_season-review":
      "Compare table, history and finances. Set two priorities for the next window.",
  },
  es: {
    heading: "Tutorial de la carrera",
    intro:
      "Sigue donde lo dejaste. La guía reconoce lo que ya hiciste en la carrera, y también puedes marcar lo que repasaste.",
    count: "{n} de {total} lecciones completadas",
    split: "Hechas en la carrera: {done}. Marcadas por ti: {marked}.",
    progress: "Progreso del tutorial",
    next: "Próximo paso",
    go: "Continuar: {title}",
    all: "Ya pasaste por todas las lecciones. Vuelve a cualquier capítulo cuando quieras.",
    pending: "Mostrar solo las lecciones pendientes",
    nothing: "Ninguna lección pendiente.",
    proved: "Completada en la carrera",
    marked: "Marcada por ti",
    try: "Pruébalo.",
    open: "Abrir pantalla",
    openThis: "Abrir la pantalla de la lección {title}",
    mark: "Marcar como repasada",
    unmark: "Quitar la marca",
    clear: "Borrar marcas",
    faq: "Ver preguntas frecuentes",

    chapter_start: "Primeros pasos",
    title_club: "Conoce tu club",
    do_club: "Mira la meta de la directiva, el próximo partido y el presupuesto disponible.",
    title_objectives: "Elige tu próximo objetivo",
    do_objectives: "Mira los hitos de la temporada en el panel y elige el próximo compromiso.",
    chapter_team: "Plantilla y táctica",
    title_squad: "Arma tus titulares",
    do_squad:
      "Abre la ficha de los jugadores y elige 11 sin lesión ni suspensión. Guarda opciones para el banquillo.",
    try_squad:
      "Compara la condición física de dos titulares de la misma posición antes de cambiar la alineación.",
    title_tactics: "Define cómo jugar",
    do_tactics: "Elige formación, mentalidad y presión según los puntos fuertes de la plantilla.",
    try_tactics:
      "Cambia una sola instrucción y observa en el partido si resolvió el problema que viste.",
    chapter_first: "Primer partido",
    title_prematch: "Prepara el partido",
    do_prematch: "Mira al rival y la alineación antes de confirmar.",
    title_match: "Sigue y ajusta",
    do_match:
      "Observa las ocasiones y el cansancio. En el descanso ajusta la táctica; usa el banquillo para cambiar a los cansados.",
    chapter_season: "Gestión de la temporada",
    title_training: "Planifica el entrenamiento",
    do_training:
      "Elige el enfoque y la intensidad. Haz un ejercicio por jornada y mira quién respondió mejor.",
    title_scouting: "Encuentra refuerzos",
    do_scouting: "Envía ojeadores y compara los informes antes de gastar en un fichaje.",
    try_scouting: "Elige una posición débil y compara dos objetivos con precios distintos.",
    title_finances: "Mantén sano al club",
    do_finances: "Compara ingresos y gastos. Guarda caja para salarios y fichajes.",
    title_contracts: "Cuida los contratos",
    do_contracts:
      "Revisa los contratos cortos y a los jugadores descontentos. Mira el efecto y el costo antes de usar un servicio.",
    chapter_market: "Mercado y calendario",
    title_transfers: "Ficha por una necesidad real",
    do_transfers:
      "Identifica la posición más débil. Compara edad, potencial y salario de dos candidatos antes de decidir si haces una oferta.",
    "title_weekly-budget": "Cierra la semana con saldo a favor",
    "do_weekly-budget":
      "Abre el extracto después de avanzar la jornada. Compara taquilla, salarios y otros gastos. Si el saldo bajó, revisa el costo de la plantilla antes del próximo fichaje.",
    "title_league-table": "Lee la tabla y ajusta tu meta",
    "do_league-table":
      "Compara tu puesto con la meta de la directiva. Mira la diferencia de puntos y de goles antes de decidir si arriesgas en el próximo partido.",
    chapter_plan: "Planifica una temporada entera",
    "title_cup-ties": "Prepara una eliminatoria",
    "do_cup-ties": "Mira la ronda de la copa y si se decide en un partido o en ida y vuelta.",
    "try_cup-ties":
      "Identifica a un titular que necesita descansar para llegar bien al próximo partido.",
    "title_coach-decisions": "Maneja una decisión de vestuario",
    "do_coach-decisions":
      "Abre la mesa de decisiones de la carrera y compara el efecto de cada respuesta en la directiva, la plantilla y la afición.",
    "try_coach-decisions":
      "Antes de confirmar, piensa quién gana con la elección y quién cargará con su costo.",
    "title_coach-week": "Haz un plan de trabajo",
    "do_coach-week":
      "En la oficina del entrenador, compara los efectos previstos de cada enfoque de la semana.",
    "try_coach-week": "Elige un enfoque según la condición física, la moral y el rival.",
    "title_board-expectations": "Negocia expectativas con la directiva",
    "do_board-expectations":
      "Mira la aprobación, la presión y la meta de la temporada antes de elegir entre resultados inmediatos y renovar la plantilla.",
    "title_match-review": "Revisa el rendimiento entre jornadas",
    "do_match-review":
      "Usa estadísticas y resultados recientes para descubrir si el problema se repite.",
    "try_match-review":
      "Ordena a los jugadores por forma y mira partido a partido. Elige un ajuste para probar en la próxima jornada.",
    "title_season-review": "Cierra el ciclo de la temporada",
    "do_season-review":
      "Compara tabla, historial y finanzas. Define dos prioridades para la próxima ventana.",
  },
};

export type TutorialText = Readonly<Record<keyof typeof pt, string>>;
export const tutorialMessages = (lang: Lang): TutorialText => featureMessages(lang, messages);
