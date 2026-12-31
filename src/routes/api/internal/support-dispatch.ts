import { rejectNonPost } from "@/lib/post-only";
import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/internal/support-dispatch")({
  server: {
    handlers: {
      GET: rejectNonPost,
      HEAD: rejectNonPost,
      POST: async ({ request }) => {
        const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
        const rejected = await authenticateCronRequest(request);
        if (rejected) {
          const rejectHeaders = new Headers(rejected.headers);
          rejectHeaders.set("cache-control", "no-store");
          rejectHeaders.set("x-content-type-options", "nosniff");
          return new Response(rejected.body, {
            status: rejected.status,
            statusText: rejected.statusText,
            headers: rejectHeaders,
          });
        }
        const { supportWebhookConfig, dispatchSupportOutbox } =
          await import("@/lib/support.server");
        const { getServerEnvObject } = await import("@/lib/cloudflare-env.server");
        const config = supportWebhookConfig(getServerEnvObject(request));
        if (!config)
          return Response.json({ ok: false, reason: "unavailable" }, { status: 503, headers });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const result = await dispatchSupportOutbox(supabaseAdmin, config);
          return Response.json({ ok: true, ...result }, { headers });
        } catch {
          return Response.json({ ok: false, reason: "unavailable" }, { status: 503, headers });
        }
      },
    },
  },
});
