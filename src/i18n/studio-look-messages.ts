import type { BeardStyle, BodyType, HairStyle } from "@/game/player-model";
import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

type Key =
  | `hair_${HairStyle}`
  | `beard_${BeardStyle}`
  | `body_${BodyType}`
  | "hair"
  | "beard"
  | "body"
  | "own"
  | "restore"
  | "fixed"
  | "height"
  | "weight"
  | "angle"
  | "angle_threeQuarter"
  | "angle_front"
  | "angle_profile"
  | "angle_back"
  | "inspect"
  | "stage"
  | "leap";

/** The look of an athlete in the studio, and the angles to see it from. */
const messages: FeatureMessages<Key> = {
  pt: {
    hair: "Cabelo",
    hair_buzz: "Raspado",
    hair_short: "Curto",
    hair_medium: "Médio",
    hair_curly: "Cacheado",
    hair_afro: "Black power",
    hair_mohawk: "Moicano",
    hair_bun: "Coque",
    hair_ponytail: "Rabo de cavalo",
    hair_dreads: "Dreads",
    hair_braids: "Tranças",
    hair_headband: "Com faixa",
    hair_bald: "Sem cabelo",
    beard: "Barba",
    beard_none: "Sem barba",
    beard_stubble: "Por fazer",
    beard_goatee: "Cavanhaque",
    beard_full: "Completa",
    beard_moustache: "Bigode",
    body: "Físico",
    body_slim: "Esguio",
    body_normal: "Atlético",
    body_strong: "Robusto",
    body_tall: "Alto",
    own: "Original do atleta",
    restore: "Restaurar aparência",
    fixed: "Altura e peso acompanham os dados físicos definidos na criação.",
    height: "Altura · {n} cm",
    weight: "Peso · {n} kg",
    angle: "Ângulo da câmera",
    angle_threeQuarter: "Três quartos",
    angle_front: "Frente",
    angle_profile: "Perfil",
    angle_back: "Costas",
    inspect: "Inspeção do movimento",
    stage: "Etapa do movimento",
    leap: "Impulsão",
  },
  en: {
    hair: "Hair",
    hair_buzz: "Buzz cut",
    hair_short: "Short",
    hair_medium: "Medium",
    hair_curly: "Curly",
    hair_afro: "Afro",
    hair_mohawk: "Mohawk",
    hair_bun: "Bun",
    hair_ponytail: "Ponytail",
    hair_dreads: "Dreads",
    hair_braids: "Braids",
    hair_headband: "With headband",
    hair_bald: "Bald",
    beard: "Beard",
    beard_none: "No beard",
    beard_stubble: "Stubble",
    beard_goatee: "Goatee",
    beard_full: "Full",
    beard_moustache: "Moustache",
    body: "Build",
    body_slim: "Slim",
    body_normal: "Athletic",
    body_strong: "Strong",
    body_tall: "Tall",
    own: "As the athlete is",
    restore: "Restore the look",
    fixed: "Height and weight follow what was set when the athlete was created.",
    height: "Height · {n} cm",
    weight: "Weight · {n} kg",
    angle: "Camera angle",
    angle_threeQuarter: "Three quarters",
    angle_front: "Front",
    angle_profile: "Side",
    angle_back: "Back",
    inspect: "Movement inspection",
    stage: "Stage of the movement",
    leap: "Take-off",
  },
  es: {
    hair: "Cabello",
    hair_buzz: "Rapado",
    hair_short: "Corto",
    hair_medium: "Medio",
    hair_curly: "Rizado",
    hair_afro: "Afro",
    hair_mohawk: "Mohicano",
    hair_bun: "Moño",
    hair_ponytail: "Cola de caballo",
    hair_dreads: "Rastas",
    hair_braids: "Trenzas",
    hair_headband: "Con cinta",
    hair_bald: "Sin cabello",
    beard: "Barba",
    beard_none: "Sin barba",
    beard_stubble: "De pocos días",
    beard_goatee: "Perilla",
    beard_full: "Completa",
    beard_moustache: "Bigote",
    body: "Físico",
    body_slim: "Delgado",
    body_normal: "Atlético",
    body_strong: "Robusto",
    body_tall: "Alto",
    own: "Como es el atleta",
    restore: "Restaurar aspecto",
    fixed: "La altura y el peso siguen los datos definidos al crear al atleta.",
    height: "Altura · {n} cm",
    weight: "Peso · {n} kg",
    angle: "Ángulo de la cámara",
    angle_threeQuarter: "Tres cuartos",
    angle_front: "Frente",
    angle_profile: "Perfil",
    angle_back: "Espalda",
    inspect: "Inspección del movimiento",
    stage: "Etapa del movimiento",
    leap: "Impulso",
  },
};

export const studioLookMessages = (lang: Lang) => featureMessages(lang, messages);
