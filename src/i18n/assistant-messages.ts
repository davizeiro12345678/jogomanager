import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title: "Assistente de IA",
  intro: "Peça ideias para o seu clube, {club}. As respostas usam os números da sua carreira.",
  generate: "Gerar",
  again: "Gerar de novo",

  director: "Diretor esportivo",
  directorHint: "Analisa o elenco e aponta os pontos fracos e o que buscar no mercado.",
  scout: "Olheiro",
  scoutHint: "Diz quais jogadores observados valem a contratação.",
  scoutEmpty: "Ainda não há relatórios. Mande observar jogadores primeiro.",
  scoutOpen: "Abrir olheiros",
  journalist: "Jornalista",
  journalistHint: "Escreve a notícia da rodada sobre o clube.",
  tactics: "Assistente tático",
  tacticsHint: "Sugere formação e instruções para o próximo adversário.",
  nextHome: "Próximo jogo: em casa, contra {opponent}.",
  nextAway: "Próximo jogo: fora, contra {opponent}.",
  noMatch: "Nenhum jogo marcado.",

  press: "Entrevista coletiva",
  pressHint: "Faça uma pergunta de jornalista. O seu treinador responde do jeito dele.",
  question: "Pergunta",
  questionExample: "Ex.: Treinador, o senhor teme a demissão?",
  ask: "Perguntar",

  chat: "Conversa com o assistente",
  chatHint: "Pergunte o que quiser sobre a sua carreira.",
  chatEmpty: "Nenhuma mensagem ainda.",
  chatLog: "Mensagens da conversa",
  you: "Você",
  assistant: "Assistente",
  typing: "O assistente está escrevendo…",
  message: "Mensagem",
  send: "Enviar",
  retry: "Tentar de novo",

  signIn: "Entre na sua conta para usar o assistente de IA.",
  monthLimit: "O limite de uso da IA deste mês acabou. Volte no mês que vem.",
  busy: "Muitos pedidos ao mesmo tempo. Espere um instante e tente de novo.",
  unavailable: "O assistente de IA não está disponível agora. Tente mais tarde.",
  failed: "O assistente não conseguiu responder agora. Tente de novo.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title: "AI assistant",
    intro:
      "Ask for ideas on running your club, {club}. Answers use your career's numbers and are written in Portuguese.",
    generate: "Generate",
    again: "Generate again",

    director: "Sporting director",
    directorHint: "Reviews the squad and points out weak spots and what to look for in the market.",
    scout: "Scout",
    scoutHint: "Says which scouted players are worth signing.",
    scoutEmpty: "There are no reports yet. Send scouts to watch players first.",
    scoutOpen: "Open scouting",
    journalist: "Journalist",
    journalistHint: "Writes the matchday news story about the club.",
    tactics: "Tactical assistant",
    tacticsHint: "Suggests a formation and instructions for the next opponent.",
    nextHome: "Next match: at home against {opponent}.",
    nextAway: "Next match: away to {opponent}.",
    noMatch: "No match scheduled.",

    press: "Press conference",
    pressHint: "Ask a journalist's question. Your manager answers in their own way.",
    question: "Question",
    questionExample: "E.g. Are you worried about losing your job?",
    ask: "Ask",

    chat: "Chat with the assistant",
    chatHint: "Ask anything about your career.",
    chatEmpty: "No messages yet.",
    chatLog: "Chat messages",
    you: "You",
    assistant: "Assistant",
    typing: "The assistant is writing…",
    message: "Message",
    send: "Send",
    retry: "Try again",

    signIn: "Sign in to use the AI assistant.",
    monthLimit: "This month's AI limit has been reached. Come back next month.",
    busy: "Too many requests at once. Wait a moment and try again.",
    unavailable: "The AI assistant is not available right now. Try again later.",
    failed: "The assistant could not answer just now. Try again.",
  },
  es: {
    title: "Asistente de IA",
    intro:
      "Pide ideas para tu club, {club}. Las respuestas usan los números de tu carrera y llegan en portugués.",
    generate: "Generar",
    again: "Generar de nuevo",

    director: "Director deportivo",
    directorHint: "Analiza la plantilla y señala los puntos débiles y qué buscar en el mercado.",
    scout: "Ojeador",
    scoutHint: "Dice qué jugadores observados vale la pena fichar.",
    scoutEmpty: "Todavía no hay informes. Primero envía ojeadores a observar jugadores.",
    scoutOpen: "Abrir ojeadores",
    journalist: "Periodista",
    journalistHint: "Escribe la noticia de la jornada sobre el club.",
    tactics: "Asistente táctico",
    tacticsHint: "Sugiere formación e instrucciones para el próximo rival.",
    nextHome: "Próximo partido: en casa contra {opponent}.",
    nextAway: "Próximo partido: fuera contra {opponent}.",
    noMatch: "No hay partidos programados.",

    press: "Rueda de prensa",
    pressHint: "Haz una pregunta de periodista. Tu entrenador responde a su manera.",
    question: "Pregunta",
    questionExample: "Ej.: Entrenador, ¿teme que lo despidan?",
    ask: "Preguntar",

    chat: "Conversación con el asistente",
    chatHint: "Pregunta lo que quieras sobre tu carrera.",
    chatEmpty: "Todavía no hay mensajes.",
    chatLog: "Mensajes de la conversación",
    you: "Tú",
    assistant: "Asistente",
    typing: "El asistente está escribiendo…",
    message: "Mensaje",
    send: "Enviar",
    retry: "Intentar de nuevo",

    signIn: "Entra en tu cuenta para usar el asistente de IA.",
    monthLimit: "Se alcanzó el límite de IA de este mes. Vuelve el mes que viene.",
    busy: "Demasiadas solicitudes a la vez. Espera un momento e inténtalo de nuevo.",
    unavailable: "El asistente de IA no está disponible ahora. Inténtalo más tarde.",
    failed: "El asistente no pudo responder ahora. Inténtalo de nuevo.",
  },
};

export type AssistantText = Readonly<Record<keyof typeof pt, string>>;

export const assistantMessages = (lang: Lang): AssistantText => featureMessages(lang, messages);
