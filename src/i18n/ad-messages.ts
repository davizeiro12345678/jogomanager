import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  own: "Sugestão do jogo",
  partner: "Patrocinado",

  "career-training_title": "Prepare o time antes da próxima rodada",
  "career-training_body": "O treino tático melhora o entrosamento, a forma e a confiança.",
  "career-training_cta": "Abrir treinos",
  "visual-profile_title": "Ajuste a imagem do estádio",
  "visual-profile_body": "Escolha entre um jogo mais fluido e um mais detalhado neste aparelho.",
  "visual-profile_cta": "Ajustar gráficos",
  "scouting-tools_title": "Encontre opções para o seu elenco",
  "scouting-tools_body": "Compare posição, idade e nível antes de abrir uma negociação.",
  "scouting-tools_cta": "Buscar jogadores",
  "career-cloud_title": "Leve sua carreira para outro aparelho",
  "career-cloud_body": "Guarde temporadas, títulos e preferências na sua conta.",
  "career-cloud_cta": "Entrar na conta",

  seenTitle: "Sugestões que você viu",
  seenEmpty: "Nenhuma sugestão apareceu neste aparelho até agora.",
  seenCounts: "Vistas: {seen} · Abertas: {opened} · Fechadas: {closed}",
  store: "Itens da loja",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    own: "Suggested by the game",
    partner: "Sponsored",

    "career-training_title": "Prepare the team before the next round",
    "career-training_body": "Tactical training improves teamwork, form and confidence.",
    "career-training_cta": "Open training",
    "visual-profile_title": "Adjust how the stadium looks",
    "visual-profile_body": "Choose between a smoother and a more detailed game on this device.",
    "visual-profile_cta": "Adjust graphics",
    "scouting-tools_title": "Find options for your squad",
    "scouting-tools_body": "Compare position, age and level before you open a negotiation.",
    "scouting-tools_cta": "Search players",
    "career-cloud_title": "Take your career to another device",
    "career-cloud_body": "Keep seasons, titles and preferences in your account.",
    "career-cloud_cta": "Sign in",

    seenTitle: "Suggestions you have seen",
    seenEmpty: "No suggestion has appeared on this device so far.",
    seenCounts: "Seen: {seen} · Opened: {opened} · Closed: {closed}",
    store: "Store items",
  },
  es: {
    own: "Sugerencia del juego",
    partner: "Patrocinado",

    "career-training_title": "Prepara al equipo antes de la próxima jornada",
    "career-training_body":
      "El entrenamiento táctico mejora la compenetración, la forma y la confianza.",
    "career-training_cta": "Abrir entrenamientos",
    "visual-profile_title": "Ajusta la imagen del estadio",
    "visual-profile_body":
      "Elige entre un juego más fluido y uno más detallado en este dispositivo.",
    "visual-profile_cta": "Ajustar gráficos",
    "scouting-tools_title": "Encuentra opciones para tu plantilla",
    "scouting-tools_body": "Compara posición, edad y nivel antes de abrir una negociación.",
    "scouting-tools_cta": "Buscar jugadores",
    "career-cloud_title": "Lleva tu carrera a otro dispositivo",
    "career-cloud_body": "Guarda temporadas, títulos y preferencias en tu cuenta.",
    "career-cloud_cta": "Entrar en la cuenta",

    seenTitle: "Sugerencias que has visto",
    seenEmpty: "Ninguna sugerencia ha aparecido en este dispositivo hasta ahora.",
    seenCounts: "Vistas: {seen} · Abiertas: {opened} · Cerradas: {closed}",
    store: "Artículos de la tienda",
  },
};

export type AdText = Readonly<Record<keyof typeof pt, string>>;
/** A campaign with a title, a body and an action in every language. */
export type CampaignId = {
  [K in keyof typeof pt]: K extends `${infer Id}_title` ? Id : never;
}[keyof typeof pt];
export const adMessages = (lang: Lang): AdText => featureMessages(lang, messages);
