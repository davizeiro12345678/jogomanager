import { describe, expect, it } from "vitest";

import { managerCreationMessages } from "@/i18n/manager-creation-messages";
import { cinematicLook } from "./cinematic-actor";
import { MANAGER_SKINS } from "./manager-look-options";

const words = managerCreationMessages("pt-BR");
const look = (change: object) =>
  cinematicLook(3, {
    skin: 0,
    hair: 1,
    hairColor: "#2b2118",
    beard: 0,
    outfit: 0,
    ...change,
  });

/** The creator says "this is how you appear in the scenes": the order must be the same. */
describe("the manager in the scenes", () => {
  it.each(MANAGER_SKINS.map((color, skin) => [skin, color]))("keeps skin %i", (skin, color) => {
    expect(look({ skin }).skin).toBe(color);
  });

  it.each([
    [0, "Careca", "bald"],
    [1, "Curto", "short"],
    [2, "Volumoso", "afro"],
    [3, "Longo", "ponytail"],
    [4, "Ondulado", "curly"],
    [5, "Coque", "bun"],
    [6, "Repartido", "medium"],
  ])("cuts hair %i (%s) as %s", (hair, name, style) => {
    expect(words[`hair${hair}` as keyof typeof words]).toBe(name);
    expect(look({ hair }).hairStyle).toBe(style);
  });

  it.each([
    [0, "Sem barba", "none"],
    [1, "Bigode", "moustache"],
    [2, "Curta", "goatee"],
    [3, "Completa", "full"],
    [4, "Por fazer", "stubble"],
  ])("grows beard %i (%s) as %s", (beard, name, style) => {
    expect(words[`beard${beard}` as keyof typeof words]).toBe(name);
    expect(look({ beard }).beard).toBe(style);
  });
});
