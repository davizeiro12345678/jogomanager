/**
 * Paletas do retrato vetorial do treinador. São tintas do desenho, não cores da
 * interface: ficam aqui para o retrato e as amostras da criação usarem as mesmas.
 */

export const HAIR_COLORS = [
  "#2b2118",
  "#131313",
  "#6b4423",
  "#b07d3a",
  "#d8cdbd",
  "#8c8c8c",
  "#7a2f1d",
];

export const MANAGER_SKINS = ["#f2d4bb", "#e8bd97", "#d29a6e", "#b57748", "#8a5433", "#5c3721"];

export const MANAGER_OUTFITS = [
  { body: "#1b2432", collar: "#f4f4f5", accent: "#c8a24a" }, // terno
  { body: "#123d2c", collar: "#0f5132", accent: "#8bd6a6" }, // agasalho
  { body: "#2f3a45", collar: "#4c5966", accent: "#9fb3c8" }, // casual
];

export const PORTRAIT_INK = {
  backdrop: ["#2c4a36", "#14202a", "#080d12"],
  eye: "#f6f3ee",
  iris: "#4a3424",
  pupil: "#0d0d0d",
  cheek: "#c0504d",
};

/** Shirt colours of a scene whose club is not in the list any more. */
export const SCENE_COLORS = ["#0a8f3c", "#0b1220"] as const;
