import { expect, it } from "vitest";

import { MENTALITIES, PRESSING, WIDTHS } from "@/game/formations";

import { deskMessages } from "./desk-messages";

it("gives every tactic option of the board a label in each language", () => {
  for (const lang of ["pt-BR", "en", "es"] as const) {
    const text = deskMessages(lang);
    expect(text.mentalities, lang).toHaveLength(MENTALITIES.length);
    expect(text.pressings, lang).toHaveLength(PRESSING.length);
    expect(text.widths, lang).toHaveLength(WIDTHS.length);
    expect(text.sectors, lang).toHaveLength(5);
    expect(text.depths, lang).toHaveLength(3);
    expect(text.flanks, lang).toHaveLength(3);
  }
});

it("falls back to English for languages without their own text", () => {
  expect(deskMessages("de")).toBe(deskMessages("en"));
  expect(deskMessages("pt-PT")).toBe(deskMessages("pt-BR"));
});
