/** The areas of the player career, in the order they are shown. */
export const TABS = [
  "semana",
  "calendario",
  "saude",
  "atributos",
  "selecao",
  "contrato",
  "noticias",
  "historico",
] as const;

export type Tab = (typeof TABS)[number];
