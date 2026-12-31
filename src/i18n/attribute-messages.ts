import { ATTR_LABELS, type DetailedAttributes } from "@/game/attributes";

type Attribute = keyof DetailedAttributes;

const es: Readonly<Record<Attribute, string>> = {
  finishing: "Definición",
  dribbling: "Regate",
  technique: "Técnica",
  ballControl: "Control de balón",
  flair: "Creatividad",
  passing: "Pase",
  vision: "Visión de juego",
  crossing: "Centros",
  firstTouch: "Primer toque",
  longShots: "Tiro lejano",
  setPieces: "Balón parado",
  marking: "Marcaje",
  tackling: "Entrada",
  heading: "Cabeceo",
  interceptions: "Intercepción",
  anticipation: "Anticipación",
  concentration: "Concentración",
  bravery: "Valentía",
  aggression: "Agresividad",
  pace: "Velocidad",
  acceleration: "Aceleración",
  strength: "Fuerza",
  stamina: "Resistencia",
  agility: "Agilidad",
  jumping: "Salto",
  balance: "Equilibrio",
  naturalFitness: "Condición natural",
  injuryResistance: "Resistencia a lesiones",
  positioning: "Colocación",
  composure: "Serenidad",
  leadership: "Liderazgo",
  workRate: "Entrega",
  discipline: "Disciplina",
  decisions: "Decisión",
  offBall: "Movimiento sin balón",
  teamwork: "Trabajo en equipo",
  determination: "Determinación",
  consistency: "Regularidad",
  reflexes: "Reflejos",
  handling: "Blocaje",
  aerialReach: "Salida aérea",
  distribution: "Saque",
  oneOnOnes: "Uno contra uno",
  commandOfArea: "Mando del área",
  rushingOut: "Salida del arco",
  communication: "Comunicación",
};

/** Portuguese comes from the game; the English name is the key itself, in words. */
export function attributeName(key: Attribute, locale: "pt" | "en" | "es"): string {
  if (locale === "pt") return ATTR_LABELS[key];
  if (locale === "es") return es[key];
  const words = key.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words[0]!.toUpperCase() + words.slice(1);
}

/** The five areas a player is summed up in. */
export const AREAS = ["pace", "shooting", "passing", "defending", "physical"] as const;
const AREA_NAMES = {
  pt: "Ritmo|Finalização|Passe|Defesa|Físico",
  en: "Pace|Shooting|Passing|Defending|Physical",
  es: "Ritmo|Definición|Pase|Defensa|Físico",
};
export const areaNames = (locale: "pt" | "en" | "es") => AREA_NAMES[locale].split("|");
