import { rejectNonPost } from "@/lib/post-only";
import { createFileRoute } from "@tanstack/react-router";
import { isApiFootballPhase } from "@/lib/apifootball-phases";
import { constantTimeSecretMatch } from "@/lib/constant-time-secret";

/**
 * Manual / scheduled importer trigger.
 * Protected by a shared secret so it can be called by cron but not by the public.
 *
 *   POST /api/public/sync-football?scope=seed|clubs|squads|history|premium|stats|career|all&limit=40&offset=0
 *   Header: x-sync-secret: <LOVABLE_CRON_SECRET>
 */
export const Route = createFileRoute("/api/public/sync-football")({
  server: {
    handlers: {
      GET: rejectNonPost,
      HEAD: rejectNonPost,
      POST: async ({ request }) => {
        const noStoreHeaders = { "cache-control": "no-store" };
        const { getServerEnv } = await import("@/lib/cloudflare-env.server");
        const secret =
          getServerEnv("FOOTBALL_SYNC_SECRET", request) ||
          getServerEnv("LOVABLE_CRON_SECRET", request);
        const provided = request.headers.get("x-sync-secret");
        if (!secret || !(await constantTimeSecretMatch(provided, secret))) {
          return new Response("Unauthorized", {
            status: 401,
            headers: noStoreHeaders,
          });
        }
        const url = new URL(request.url);
        const scope = url.searchParams.get("scope") ?? "clubs";
        // An authenticated cron call processes a single DB-leased phase.
        // Paused phases are never claimed, and no API call is made without credentials.
        if (scope === "apifootball-managed") {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const claim = await supabaseAdmin.rpc("claim_api_football_import_phase");
          if (claim.error)
            return Response.json(
              { ok: false, error: "Job claim failed" },
              { status: 500, headers: noStoreHeaders },
            );
          const lease = claim.data?.[0];
          if (!lease)
            return Response.json(
              { ok: true, scheduled: false, reason: "No queued API-Football phases" },
              { headers: noStoreHeaders },
            );
          const offset = lease.out_offset;
          const token = lease.out_token;
          if (
            !isApiFootballPhase(lease.out_phase) ||
            typeof offset !== "number" ||
            !Number.isSafeInteger(offset) ||
            offset < 0 ||
            typeof token !== "string" ||
            token.length < 1
          ) {
            return Response.json(
              { ok: false, error: "Invalid import lease" },
              { status: 409, headers: noStoreHeaders },
            );
          }
          const { runApiFootballImport } = await import("@/lib/apifootball-import.server");
          // Phase values are constrained by the database CHECK constraint.
          const phase = lease.out_phase as import("@/lib/apifootball-import.server").Phase;
          const result = await runApiFootballImport({
            phase,
            offset,
            limit: lease.out_limit,
            budgetMs: 50_000,
          });
          const finish = await supabaseAdmin.rpc("complete_api_football_import_phase", {
            p_phase: lease.out_phase,
            p_token: token,
            p_processed: result.processed,
            p_next_offset: result.nextOffset,
            p_error: result.ok ? null : (result.error ?? "Unknown import failure"),
          });
          if (finish.error || finish.data !== true) {
            return Response.json(
              { ok: false, error: "Job completion conflict" },
              { status: 409, headers: noStoreHeaders },
            );
          }
          return Response.json(
            { ...result, scheduled: true },
            { status: result.ok ? 200 : 503, headers: noStoreHeaders },
          );
        }
        if (scope === "apifootball") {
          const p = url.searchParams.get("phase");
          if (!isApiFootballPhase(p)) {
            return new Response("Invalid phase", { status: 400, headers: noStoreHeaders });
          }
          const phase = p;
          const n = (k: string, d: number, max: number) => {
            const v = Number(url.searchParams.get(k) ?? d);
            return Number.isSafeInteger(v) && v >= 0 && v <= max ? v : d;
          };
          const { runApiFootballImport } = await import("@/lib/apifootball-import.server");
          const r = await runApiFootballImport({
            phase,
            offset: n("offset", 0, 1_000_000),
            limit: Math.max(1, n("limit", 60, 500)),
            budgetMs: Math.max(5_000, n("budgetMs", 50_000, 90_000)),
          });
          return Response.json(r, {
            status: r.ok ? 200 : 500,
            headers: { "cache-control": "no-store" },
          });
        }
        if (
          ![
            "seed",
            "clubs",
            "squads",
            "history",
            "all",
            "premium",
            "stats",
            "career",
            "premium-chain",
          ].includes(scope)
        ) {
          return new Response("Invalid scope", { status: 400, headers: noStoreHeaders });
        }
        const phase = url.searchParams.get("phase");
        const phases = [
          "leagues",
          "teams",
          "kits",
          "players",
          "schedule",
          "events",
          "details",
        ] as const;
        if (scope === "premium-chain" && (!phase || !phases.some((item) => item === phase))) {
          return new Response("Invalid premium phase", { status: 400, headers: noStoreHeaders });
        }
        const leagueId = url.searchParams.get("leagueId") ?? undefined;
        const season = url.searchParams.get("season") ?? undefined;
        if (
          scope === "premium-chain" &&
          phase === "schedule" &&
          (!leagueId ||
            !/^\d{1,12}$/.test(leagueId) ||
            !season ||
            !/^\d{4}(?:-\d{4})?$/.test(season))
        ) {
          return new Response("Invalid league or season", { status: 400, headers: noStoreHeaders });
        }
        const num = (k: string, d: number, min: number, max: number) => {
          const raw = url.searchParams.get(k);
          const value = raw === null ? d : Number(raw);
          return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
        };
        const limit = num("limit", scope === "career" ? 200 : 40, 1, 600);
        const offset = num("offset", 0, 0, 1_000_000);
        const concurrency = num("concurrency", 4, 1, 8);
        const budgetMs = num("budgetMs", 45_000, 5_000, 90_000);
        if (limit === null || offset === null || concurrency === null || budgetMs === null) {
          return new Response("Invalid pagination or budget", {
            status: 400,
            headers: noStoreHeaders,
          });
        }

        const { runSync } = await import("@/lib/football-sync.server");
        const result = await runSync({
          scope,
          limit,
          offset,
          concurrency,
          budgetMs,
          ...(leagueId ? { leagueId } : {}),
          ...(season ? { season } : {}),
          ...(scope === "premium-chain" ? { phase: phases.find((item) => item === phase) } : {}),
        });

        const body = result.ok
          ? { ok: true, scope: result.scope, items: result.items, detail: result.detail }
          : { ok: false, scope: result.scope, error: "Football sync failed" };

        return new Response(JSON.stringify(body), {
          status: result.ok ? 200 : 500,
          headers: { "content-type": "application/json", "cache-control": "no-store" },
        });
      },
    },
  },
});
