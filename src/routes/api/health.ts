import { createFileRoute } from "@tanstack/react-router";
import { selectSupabaseRuntimeEnvironment } from "@/integrations/supabase/runtime-environment.server";
import { checkBackendHealth, requestCloudflareBindings } from "@/lib/backend-health.server";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // Use per-request adapter context when the native module is unavailable.
        // Never trust client-supplied headers as a source of environment keys.
        let environment = selectSupabaseRuntimeEnvironment(
          process.env,
          requestCloudflareBindings(request),
        );
        try {
          const native = (await import("cloudflare:workers")).env as Record<string, unknown>;
          if (native && typeof native === "object") {
            environment = selectSupabaseRuntimeEnvironment(environment, native);
          }
        } catch {
          // Node previews do not implement Cloudflare's native module scheme.
        }
        const health = await checkBackendHealth(environment);
        return Response.json(health, {
          status: health.status === "ready" ? 200 : 503,
          headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
        });
      },
    },
  },
});
