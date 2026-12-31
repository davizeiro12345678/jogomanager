import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

import { I18nContext } from "@/i18n/context";
import { RUNTIME_APPROVED_LOCALES } from "@/i18n/locale-runtime-manifest";
import { LanguagePicker } from "./LanguagePicker";

it("offers, and counts, only the languages the game can change to", () => {
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(LanguagePicker),
    ),
  );
  const offered = [...html.matchAll(/<option value="([^"]+)"/g)].map(([, lang]) => lang);
  expect([...offered].sort()).toEqual([...RUNTIME_APPROVED_LOCALES].sort());
  expect(html).toContain(`<span class="preference-badge">${offered.length}</span>`);
});
