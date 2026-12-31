import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";

import { publicBaseUrlFor as baseUrlFor } from "@/lib/site-host";
import { sitemapXml } from "@/lib/sitemap-xml";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        new Response(sitemapXml(baseUrlFor(request)), {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        }),
    },
  },
});
