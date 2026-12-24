import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** `character` follows the order of PERSONALITIES. */
const pt = {
  person: "Camisa {n} · {pos} · {age} anos · {club}",
  noClub: "sem clube",
  body: "{height} cm · {weight} kg · pé {foot}",
  level: "Nível",
  potential: "Potencial",
  condition: "Condição",
  morale: "Moral",
  bond: "Afinidade com você",
  wage: "Salário",
  value: "Valor",
  personality: "Personalidade: {name}",
  character: "",
  how: "Como o nível é calculado",
  part: "{points} pontos, peso de {weight}%",
  base: "Base pela posição",
  start: "Nível inicial",
  form: "Forma recente",
  now: "Nível atual",
  clubs: "Passagem por clubes",
  record: "Jogos: {apps} · Gols: {goals}",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    person: "Shirt {n} · {pos} · age {age} · {club}",
    noClub: "no club",
    body: "{height} cm · {weight} kg · foot: {foot}",
    level: "Level",
    potential: "Potential",
    condition: "Condition",
    morale: "Morale",
    bond: "Bond with you",
    wage: "Wage",
    value: "Value",
    personality: "Personality: {name}",
    character:
      "Pulls the group along and lifts morale in bad spells.|Always trains at the limit. Improves steadily and rarely complains.|Wants titles and the spotlight. Gets unhappy if the club does not compete at the top.|Explosive. Plays very well or very badly, and gets more cards.|Attached to the club and the city. Hard to convince to leave.|Handles pressure well and grows in decisive matches.",
    how: "How the level is worked out",
    part: "{points} points, {weight}% weight",
    base: "Base for the position",
    start: "Starting level",
    form: "Recent form",
    now: "Current level",
    clubs: "Previous clubs",
    record: "Matches: {apps} · Goals: {goals}",
  },
  es: {
    person: "Dorsal {n} · {pos} · {age} años · {club}",
    noClub: "sin club",
    body: "{height} cm · {weight} kg · pie {foot}",
    level: "Nivel",
    potential: "Potencial",
    condition: "Condición",
    morale: "Moral",
    bond: "Afinidad contigo",
    wage: "Salario",
    value: "Valor",
    personality: "Personalidad: {name}",
    character:
      "Tira del grupo y levanta la moral en las malas rachas.|Entrena siempre al límite. Mejora de forma constante y rara vez se queja.|Quiere títulos y focos. Se disgusta si el club no pelea arriba.|Explosivo. Rinde muy bien o muy mal, y ve más tarjetas.|Ligado al club y a la ciudad. Difícil de convencer para salir.|Responde bien a la presión y crece en partidos decisivos.",
    how: "Cómo se calcula el nivel",
    part: "{points} puntos, peso del {weight}%",
    base: "Base por la posición",
    start: "Nivel inicial",
    form: "Forma reciente",
    now: "Nivel actual",
    clubs: "Paso por clubes",
    record: "Partidos: {apps} · Goles: {goals}",
  },
};

export type SheetMessages = Readonly<Record<keyof typeof pt, string>>;
export const sheetMessages = (lang: Lang) => featureMessages(lang, messages);
