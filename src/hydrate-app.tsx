import { RouterProvider } from "@tanstack/react-router";
import { hydrateStart } from "@tanstack/react-start/client";
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { initialLanguage } from "./i18n/initial-language";
import { openingPage } from "./i18n/opening-page";

/**
 * What `StartClient` does, with one more thing to wait for: the server already
 * wrote the page in the reader's language, and React may only take it over when
 * the browser knows the same words. Portuguese and English menus travel with it.
 */
export async function hydrateApp() {
  const lang = initialLanguage();
  const pack =
    lang === "pt-BR" || lang === "en"
      ? undefined
      : import("./i18n/language-loader").then((loader) => loader.prepareLanguage(lang));
  // The modules of the page arrive here, and each one asks for what it needs.
  const router = await hydrateStart();
  await Promise.all([pack, openingPage()]);
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>,
    );
  });
}
