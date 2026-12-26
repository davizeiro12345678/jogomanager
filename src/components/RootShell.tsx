import { Scripts, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { RouteHeadContent } from "@/components/RouteHeadContent";
import { initialLanguage } from "@/i18n/initial-language";
import { languageDirection, pageLanguage } from "@/i18n/page-language";
import { isLightweightCssPath } from "@/lib/public-content-routes";

export function RootShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  // Portuguese is the page search engines index: its markup says nothing new.
  const lang = initialLanguage();
  const page = pageLanguage(pathname, lang);
  return (
    <html
      lang={page}
      dir={languageDirection(page) === "rtl" ? "rtl" : undefined}
      data-ui-lang={lang === "pt-BR" ? undefined : lang}
      className="dark"
      data-public-shell={isLightweightCssPath(pathname) || undefined}
    >
      <head>
        <RouteHeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
