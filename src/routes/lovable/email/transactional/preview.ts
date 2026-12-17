import { rejectNonPost } from "@/lib/post-only";
import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { constantTimeSecretMatch, extractBearerToken } from "@/lib/constant-time-secret";

// Renders all registered templates with their previewData.
// Gated by LOVABLE_API_KEY — only the Go API calls this.

export const Route = createFileRoute("/lovable/email/transactional/preview")({
  server: {
    handlers: {
      GET: rejectNonPost,
      HEAD: rejectNonPost,
      POST: async ({ request }) => {
        const { getServerEnv } = await import("@/lib/cloudflare-env.server");
        const apiKey = getServerEnv("LOVABLE_API_KEY", request);
        if (!apiKey) {
          return Response.json({ error: "Server configuration error" }, { status: 500 });
        }

        // Verify the caller is authorized with LOVABLE_API_KEY
        const token = extractBearerToken(request.headers.get("Authorization"));
        if (!(await constantTimeSecretMatch(token, apiKey))) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        // Only authorized preview calls may load the heavy renderer/registry.
        const [{ render }, { TEMPLATES }] = await Promise.all([
          import("@react-email/render"),
          import("@/lib/email-templates/registry"),
        ]);
        const templateNames = Object.keys(TEMPLATES);
        const results: Array<{
          templateName: string;
          displayName: string;
          subject: string;
          html: string;
          status: "ready" | "preview_data_required" | "render_failed";
          errorMessage?: string;
        }> = [];

        for (const name of templateNames) {
          const entry = TEMPLATES[name];
          if (!entry) continue;
          const displayName = entry.displayName || name;

          if (!entry.previewData) {
            results.push({
              templateName: name,
              displayName,
              subject: "",
              html: "",
              status: "preview_data_required",
            });
            continue;
          }

          try {
            const html = await render(
              React.createElement(entry.component, entry.previewData as never),
            );
            const resolvedSubject =
              typeof entry.subject === "function"
                ? entry.subject(entry.previewData)
                : entry.subject;

            results.push({
              templateName: name,
              displayName,
              subject: resolvedSubject,
              html,
              status: "ready",
            });
          } catch (err) {
            console.error("Failed to render template for preview", {
              template: name,
              error: err,
            });
            results.push({
              templateName: name,
              displayName,
              subject: "",
              html: "",
              status: "render_failed",
              errorMessage: err instanceof Error ? err.message : String(err),
            });
          }
        }

        return Response.json({ templates: results }, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
