import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** `topics` and `reasons` follow the order of INTERVIEW_LABELS; Portuguese has them there. */
const pt = {
  label: "Relações e imprensa",
  title: "Como você é visto",
  hint: "Muda com as suas escolhas e com os resultados.",
  reputation: "Reputação",
  press: "Com a imprensa",
  group: "Com o grupo",
  style: "Estilo de jogo",
  fansBond: "Relação com a torcida",
  boardBond: "Relação com a diretoria",
  youth: "Com os jovens",

  trust: "Confiança da torcida",
  heat: "Cobrança",
  crowd: "Procura por ingressos",
  apoio: "A torcida apoia",
  cobrança: "A torcida cobra resposta",
  protesto: "A torcida protesta",
  trustHint: "Sobe com continuidade",
  heatHint: "Pesa no clima do estádio",
  crowdHint: "Em relação ao normal",

  tabs: "Vida do clube",
  tabPress: "Imprensa",
  tabBonds: "Jogadores",
  tabMemories: "Lembranças",

  interview: "Dar entrevista",
  interviewHint: "Uma por rodada. A resposta mexe com jogadores, torcida e diretoria.",
  blocked: "Você já falou com a imprensa nesta rodada.",
  waits: "Ainda não aconteceu",
  bondsHint: "Minutos, promessas e conversas contam. Fale com os insatisfeitos na tela do elenco.",
  person: "{pos} · {age} anos · {name}",
  bond: "Confiança {trust}% · Respeito {respect}%",
  showAll: "Mostrar os {n} jogadores",
  memories: "Lembranças da carreira",
  when: "Temporada {s}, rodada {n} · {club}",
  strong: "Momento marcante",
  noMemories: "Nenhuma lembrança ainda",
  noMemoriesHint: "A primeira partida, entrevista ou conversa começa esta história.",

  topics: "",
  reasons: "",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    label: "Relationships and press",
    title: "How people see you",
    hint: "Changes with your choices and your results.",
    reputation: "Reputation",
    press: "With the press",
    group: "With the group",
    style: "Playing style",
    fansBond: "Relationship with the fans",
    boardBond: "Relationship with the board",
    youth: "With young players",

    trust: "Fan trust",
    heat: "Demands",
    crowd: "Demand for tickets",
    apoio: "The fans are supportive",
    cobrança: "The fans want an answer",
    protesto: "The fans are protesting",
    trustHint: "Rises with continuity",
    heatHint: "Weighs on the stadium mood",
    crowdHint: "Compared with normal",

    tabs: "Club life",
    tabPress: "Press",
    tabBonds: "Players",
    tabMemories: "Memories",

    interview: "Give an interview",
    interviewHint: "One per round. Your answer affects players, fans and board.",
    blocked: "You have already spoken to the press this round.",
    waits: "It has not happened yet",
    bondsHint: "Minutes, promises and talks count. Speak to unhappy players on the squad screen.",
    person: "{pos} · age {age} · {name}",
    bond: "Trust {trust}% · Respect {respect}%",
    showAll: "Show all {n} players",
    memories: "Career memories",
    when: "Season {s}, round {n} · {club}",
    strong: "Landmark moment",
    noMemories: "No memories yet",
    noMemoriesHint: "The first match, interview or talk starts this story.",

    topics:
      "Next match|Before the derby|After the defeat|After the title|Presenting a signing|Unhappy player|Internal crisis|Continental final|Winning run|Risk of the sack|Contract renewal",
    reasons:
      "Your plan for the club's next match.|A historic rival comes next.|The press wants to talk about the last result.|A recent title sets the tone.|A new player opens this subject.|Someone has complained.|Pressure and dressing-room mood are on the agenda.|The club has reached a continental final.|Several wins in a row.|The board wants results to keep you.|A contract close to its end, or just renewed.",
  },
  es: {
    label: "Relaciones y prensa",
    title: "Cómo te ven",
    hint: "Cambia con tus decisiones y con los resultados.",
    reputation: "Reputación",
    press: "Con la prensa",
    group: "Con el grupo",
    style: "Estilo de juego",
    fansBond: "Relación con la afición",
    boardBond: "Relación con la directiva",
    youth: "Con los jóvenes",

    trust: "Confianza de la afición",
    heat: "Exigencia",
    crowd: "Demanda de entradas",
    apoio: "La afición apoya",
    cobrança: "La afición exige respuesta",
    protesto: "La afición protesta",
    trustHint: "Sube con la continuidad",
    heatHint: "Pesa en el ambiente del estadio",
    crowdHint: "Respecto a lo normal",

    tabs: "Vida del club",
    tabPress: "Prensa",
    tabBonds: "Jugadores",
    tabMemories: "Recuerdos",

    interview: "Dar una entrevista",
    interviewHint: "Una por jornada. La respuesta afecta a jugadores, afición y directiva.",
    blocked: "Ya hablaste con la prensa en esta jornada.",
    waits: "Aún no ha ocurrido",
    bondsHint:
      "Cuentan los minutos, las promesas y las charlas. Habla con los descontentos en la pantalla de la plantilla.",
    person: "{pos} · {age} años · {name}",
    bond: "Confianza {trust}% · Respeto {respect}%",
    showAll: "Mostrar los {n} jugadores",
    memories: "Recuerdos de la carrera",
    when: "Temporada {s}, jornada {n} · {club}",
    strong: "Momento señalado",
    noMemories: "Ningún recuerdo todavía",
    noMemoriesHint: "El primer partido, entrevista o charla empieza esta historia.",

    topics:
      "Próximo partido|Antes del clásico|Después de la derrota|Después del título|Presentación de un fichaje|Jugador descontento|Crisis interna|Final continental|Racha de victorias|Riesgo de despido|Renovación de contrato",
    reasons:
      "Tu plan para el próximo partido del club.|Un rival histórico es el siguiente.|La prensa quiere hablar del último resultado.|Un título reciente marca la rueda de prensa.|Un nuevo jugador abre este tema.|Alguien se ha quejado.|La presión y el vestuario están en la agenda.|El club llegó a una final continental.|Varias victorias seguidas.|La directiva pide resultados para mantenerte.|Un contrato cerca del final o recién renovado.",
  },
};

export const worldMessages = (lang: Lang) => featureMessages(lang, messages);
