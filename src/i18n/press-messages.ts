import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

export const PRESS_TOPICS = [
  "momento",
  "craque",
  "lesao",
  "rival",
  "objetivo",
  "vestiario",
] as const;

/** Answers come in one order, split by "|": confident, careful, provocative. */
const pt = {
  title: "Coletiva pré-jogo",
  where: "Pergunta {n} de {total} · Rodada {round}",
  outlets: "Gazeta Esportiva|TV do Clube|Rádio Lance",
  answer: "Sua resposta",
  tones: "Confiante|Cauteloso|Provocador",
  effect: "Efeito da resposta",
  morale: "Moral",
  approval: "Diretoria",
  fanApproval: "Torcida",
  pressure: "Pressão",
  next: "Próxima pergunta",
  finish: "Encerrar a coletiva",
  closed: "Coletiva encerrada",
  closedHint: "Você já falou com a imprensa nesta rodada. Volte depois do jogo.",
  after: "Manchete do dia seguinte",
  afterHint: "Tom que ficou: {tone}. Os efeitos já valem.",
  back: "Voltar ao painel",
  none: "Sem perguntas nesta rodada",

  winning: "Time embalado com {n} vitórias. O que mudou no trabalho?",
  losing: "São {n} derrotas seguidas. O cargo está ameaçado?",
  moment: "Como você avalia o momento do time?",
  momento:
    "Mudou tudo: confiança, treino, entrega. Quem duvidou vai ter que engolir.|Trabalho diário, sem euforia e sem desespero. O campeonato é longo.|Ameaça é para quem não trabalha. Aqui se trabalha, e quem não gostar que apite contra.",
  star: "{star} decide jogos sozinho. O time depende demais dele?",
  craque:
    "{star} é craque e craque decide. O time joga para ele brilhar, sem vergonha disso.|Temos um elenco. O brilho individual aparece porque o coletivo funciona.|Depende? O rival que se preocupe com isso. {star} está voando e vai voar mais.",
  injured: "O departamento médico está cheio: {n} fora. Faltou planejamento físico?",
  lesao:
    "Quem está fora volta mais forte. Quem está dentro vai mostrar por que veste essa camisa.|Lesão faz parte. O departamento médico é sério e o elenco é profundo.|Planejamento? Me mostra um time sem lesão em temporada cheia. Próxima pergunta.",
  opponent: "Próximo jogo contra {rival}. Promete vitória?",
  someRival: "o rival",
  rival:
    "Prometo entrega total. E entrega total, aqui, costuma valer três pontos.|{rival} merece respeito. Vamos jogar com inteligência e buscar a vitória.|Vitória? Vou além: vai ser passeio. Guarda essa manchete.",
  onTarget: "Time em {n}º, dentro da meta. Dá para sonhar mais alto?",
  offTarget: "Time em {n}º, fora da meta. E agora?",
  noPlace: "Time fora da tabela. E agora?",
  starting: "A diretoria quer o time em {n}º ou melhor. Dá para cumprir?",
  objetivo:
    "Sonhar? A gente trabalha. O resto a tabela mostra no fim.|Um jogo de cada vez. A meta continua a mesma e vamos atrás dela.|Quem olha tabela agora não entende nada de campeonato. Me cobra no fim.",
  gossip: "Dizem que {name} está insatisfeito. O grupo rachou?",
  vestiario:
    "Grupo rachado não treina como o meu treina. Assunto encerrado dentro de casa.|Todo elenco tem conversa. O importante é que se resolve conversando.|Quem planta fofoca não veste essa camisa. {name} está fechado comigo. Ponto.",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "Pre-match press conference",
    where: "Question {n} of {total} · Round {round}",
    outlets: "Sports Gazette|Club TV|Matchday Radio",
    answer: "Your answer",
    tones: "Confident|Careful|Provocative",
    effect: "Effect of the answer",
    morale: "Morale",
    approval: "Board",
    fanApproval: "Fans",
    pressure: "Pressure",
    next: "Next question",
    finish: "End the conference",
    closed: "Press conference over",
    closedHint: "You have already faced the press this round. Come back after the match.",
    after: "Tomorrow's headline",
    afterHint: "The tone that stuck: {tone}. The effects already count.",
    back: "Back to the dashboard",
    none: "No questions this round",

    winning: "The team is flying with {n} wins. What changed in your work?",
    losing: "That is {n} defeats in a row. Is your job at risk?",
    moment: "How do you see the team's form?",
    momento:
      "Everything changed: belief, training, effort. Those who doubted us will have to swallow it.|Daily work, no euphoria and no despair. The season is long.|Threats are for those who don't work. We work here, and anyone who minds can boo.",
    star: "{star} wins matches on his own. Do you rely on him too much?",
    craque:
      "{star} is a star, and stars decide. We play to make him shine and we are not shy about it.|We have a squad. One player shines because the team works.|Rely on him? Let our rivals worry about that. {star} is flying and will fly higher.",
    injured: "The treatment room is full: {n} out. Was the fitness work badly planned?",
    lesao:
      "Those who are out come back stronger. Those who are in will show why they wear this shirt.|Injuries happen. Our medical team is serious and the squad is deep.|Planning? Show me a team with no injuries in a full season. Next question.",
    opponent: "Next up is {rival}. Do you promise a win?",
    someRival: "your rival",
    rival:
      "I promise full commitment. Around here that is usually worth three points.|{rival} deserve respect. We will play with our heads and go for the win.|A win? I'll go further: it will be a stroll. Keep that headline.",
    onTarget: "You are #{n}, on target. Can you dream higher?",
    offTarget: "You are #{n}, short of the target. What now?",
    noPlace: "You are not in the table. What now?",
    starting: "The board wants #{n} or better. Can you deliver?",
    objetivo:
      "Dream? We work. The table tells the rest at the end.|One match at a time. The target is the same and we are going after it.|Anyone reading the table now knows nothing about leagues. Ask me at the end.",
    gossip: "They say {name} is unhappy. Is the group split?",
    vestiario:
      "A split group does not train the way mine does. The matter is closed, in house.|Every squad has its talks. What matters is that talking solves it.|Whoever spreads gossip does not wear this shirt. {name} is with me. Full stop.",
  },
  es: {
    title: "Rueda de prensa previa",
    where: "Pregunta {n} de {total} · Jornada {round}",
    outlets: "Gaceta Deportiva|TV del Club|Radio Jornada",
    answer: "Tu respuesta",
    tones: "Confiado|Prudente|Provocador",
    effect: "Efecto de la respuesta",
    morale: "Moral",
    approval: "Directiva",
    fanApproval: "Afición",
    pressure: "Presión",
    next: "Siguiente pregunta",
    finish: "Terminar la rueda",
    closed: "Rueda de prensa terminada",
    closedHint: "Ya hablaste con la prensa en esta jornada. Vuelve después del partido.",
    after: "Titular del día siguiente",
    afterHint: "El tono que quedó: {tone}. Los efectos ya cuentan.",
    back: "Volver al panel",
    none: "Sin preguntas en esta jornada",

    winning: "El equipo está lanzado con {n} victorias. ¿Qué cambió en el trabajo?",
    losing: "Van {n} derrotas seguidas. ¿Peligra tu puesto?",
    moment: "¿Cómo ves el momento del equipo?",
    momento:
      "Cambió todo: confianza, entrenamiento, entrega. Quien dudó tendrá que tragárselo.|Trabajo diario, sin euforia y sin desesperación. El campeonato es largo.|Las amenazas son para quien no trabaja. Aquí se trabaja, y al que no le guste que silbe.",
    star: "{star} decide partidos solo. ¿El equipo depende demasiado de él?",
    craque:
      "{star} es un crack y los cracks deciden. El equipo juega para que brille, sin vergüenza.|Tenemos una plantilla. El brillo individual aparece porque el colectivo funciona.|¿Depende? Que se preocupe el rival. {star} está volando y volará más.",
    injured: "La enfermería está llena: {n} bajas. ¿Faltó planificación física?",
    lesao:
      "Los que están fuera vuelven más fuertes. Los que están dentro mostrarán por qué visten esta camiseta.|Las lesiones son parte del juego. El cuerpo médico es serio y la plantilla es amplia.|¿Planificación? Muéstrame un equipo sin lesiones en una temporada completa. Siguiente pregunta.",
    opponent: "Próximo partido contra {rival}. ¿Prometes la victoria?",
    someRival: "el rival",
    rival:
      "Prometo entrega total. Y la entrega total, aquí, suele valer tres puntos.|{rival} merece respeto. Jugaremos con inteligencia y buscaremos la victoria.|¿Victoria? Voy más allá: será un paseo. Guarda ese titular.",
    onTarget: "Equipo en el puesto {n}, dentro de la meta. ¿Se puede soñar más alto?",
    offTarget: "Equipo en el puesto {n}, fuera de la meta. ¿Y ahora?",
    noPlace: "Equipo fuera de la tabla. ¿Y ahora?",
    starting: "La directiva quiere al equipo en el puesto {n} o mejor. ¿Se puede cumplir?",
    objetivo:
      "¿Soñar? Nosotros trabajamos. Lo demás lo dirá la tabla al final.|Partido a partido. La meta sigue igual y vamos por ella.|Quien mira la tabla ahora no entiende nada de campeonatos. Pregúntame al final.",
    gossip: "Dicen que {name} está descontento. ¿Se rompió el grupo?",
    vestiario:
      "Un grupo roto no entrena como entrena el mío. Tema cerrado dentro de casa.|Toda plantilla tiene charlas. Lo importante es que se resuelve hablando.|Quien siembra chismes no viste esta camiseta. {name} está conmigo. Punto.",
  },
};

export type PressMessages = Readonly<Record<keyof typeof pt, string>>;
export const pressMessages = (lang: Lang) => featureMessages(lang, messages);
