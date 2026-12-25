import { ATTRIBUTES, TRAITS } from "@/game/player-career/attributes";
import { featureMessageLanguage } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** English and Spanish names; Portuguese is the engine's own label. */
const NAMES: Record<string, readonly [en: string, es: string]> = {
  finalizacao: ["Finishing", "Definición"],
  chute_longe: ["Long shots", "Tiro lejano"],
  passe_curto: ["Short passing", "Pase corto"],
  passe_longo: ["Long passing", "Pase largo"],
  cruzamento: ["Crossing", "Centros"],
  drible: ["Dribbling", "Regate"],
  dominio: ["First touch", "Control"],
  bola_parada: ["Set pieces", "Balón parado"],
  velocidade: ["Speed", "Velocidad"],
  aceleracao: ["Acceleration", "Aceleración"],
  resistencia: ["Stamina", "Resistencia"],
  forca: ["Strength", "Fuerza"],
  impulsao: ["Jumping", "Salto"],
  agilidade: ["Agility", "Agilidad"],
  visao: ["Vision", "Visión de juego"],
  decisao: ["Decisions", "Decisiones"],
  posicionamento: ["Positioning", "Colocación"],
  compostura: ["Composure", "Serenidad"],
  lideranca: ["Leadership", "Liderazgo"],
  garra: ["Determination", "Garra"],
  marcacao: ["Marking", "Marcaje"],
  desarme: ["Tackling", "Entradas"],
  carrinho: ["Sliding tackle", "Barrida"],
  cabeceio: ["Heading", "Cabeceo"],
  interceptacao: ["Interceptions", "Intercepciones"],
  reflexo: ["Reflexes", "Reflejos"],
  elasticidade: ["Diving", "Elasticidad"],
  saida_gol: ["Rushing out", "Salidas"],
  reposicao: ["Distribution", "Saque"],
  jogo_aereo: ["Aerial reach", "Juego aéreo"],
};

const TRAIT_NAMES: Record<string, readonly [en: string, es: string, enHow: string, esHow: string]> =
  {
    finalizador: ["Finisher", "Goleador", "10+ goals in a season", "10+ goles en una temporada"],
    construtor: [
      "Playmaker",
      "Creador",
      "8+ assists in a season",
      "8+ asistencias en una temporada",
    ],
    cobrador: ["Free-kick taker", "Especialista en faltas", "Set pieces 80+", "Balón parado 80+"],
    lider: ["Leader", "Líder", "Leadership 78+", "Liderazgo 78+"],
    raçudo: ["Fighter", "Luchador", "Determination 80+", "Garra 80+"],
    vidro: [
      "Injury prone",
      "De cristal",
      "3+ injuries in a season",
      "3+ lesiones en una temporada",
    ],
    paredao: ["The wall", "Muralla", "Goalkeeper averaging 7+", "Portero con media de 7+"],
    motorzinho: ["Engine", "Incansable", "Stamina 82+", "Resistencia 82+"],
  };

const column = (lang: Lang) => ({ pt: -1, en: 0, es: 1 })[featureMessageLanguage(lang)];

export function attributeList(lang: Lang) {
  const at = column(lang);
  return ATTRIBUTES.map((item) => ({ ...item, label: NAMES[item.key]?.[at] ?? item.label }));
}

export function traitList(lang: Lang) {
  const at = column(lang);
  return TRAITS.map((item) => ({
    key: item.key,
    label: TRAIT_NAMES[item.key]?.[at] ?? item.label,
    hint: (at < 0 ? undefined : TRAIT_NAMES[item.key]?.[at + 2]) ?? item.hint,
  }));
}
