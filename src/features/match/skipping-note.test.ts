import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { SkippingNote } from "./SkippingNote";

const render = (skipping: boolean, lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(SkippingNote, { skipping }),
    ),
  );

it("says that the rest of a skipped match is being played", () => {
  expect(render(true)).toContain("Jogando o resto da partida…");
  expect(render(true, "en")).toContain("Playing the rest of the match…");
  expect(render(true, "es")).toContain("Jugando el resto del partido…");
});

it("keeps its place empty before, so that a screen reader hears the change", () => {
  expect(render(false)).toBe('<div role="status"></div>');
});
