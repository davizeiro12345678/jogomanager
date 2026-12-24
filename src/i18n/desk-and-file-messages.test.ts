import { describe, expect, it } from "vitest";

import { dashboardMessages } from "./dashboard-messages";
import { deskMessages } from "./desk-messages";
import { squadMessages } from "./squad-messages";

const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dashboard and squad messages", () => {
  it.each(["pt-BR", "en", "es"] as const)(
    "%s names a mentality as the tactics board does",
    (lang) => {
      const words = dashboardMessages(lang);
      // Written twice on purpose: the board's texts are only downloaded with it.
      expect([0, 1, 2, 3, 4].map((n) => words[`mentality${n}` as "mentality0"])).toEqual(
        deskMessages(lang).mentalities,
      );
    },
  );

  it.each([
    ["dashboard", dashboardMessages],
    ["squad", squadMessages],
  ])("%s keeps the same values in every sentence of every language", (_name, messages) => {
    const pt = messages("pt-BR") as Record<string, string>;
    for (const lang of ["en", "es"] as const) {
      const other = messages(lang) as Record<string, string>;
      for (const [key, text] of Object.entries(pt))
        expect([key, slots(other[key]!)]).toEqual([key, slots(text)]);
    }
  });
});
