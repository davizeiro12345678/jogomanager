// Local Wrangler D1 fixture. NEVER deploy this file to a public Worker.
import {
  installRoundRollout,
  advanceRoundRollout,
  validateRoundRollout,
  rollbackRoundRollout,
} from "./round-rollout.mjs";
import { readImportRoundBatch } from "./round-query.mjs";

const FIXTURES = [
  ["e1", "L1", "2025", { intRound: "01" }],
  ["e2", "L1", "2025", { intRoundNumber: 2 }],
  ["e3", "L1", "2025", { intRound: "Final" }],
  ["e4", "L2", "2026", { intRound: "1" }],
  ["e5", "L2", "2026", { name: "no-round" }],
];

function response(json, status = 200) {
  return Response.json(json, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const name = url.pathname;
    if (name === "/health") return response({ ok: true, fixture: "local-only" });
    const db = env.SPORTS_DB;
    if (!db) return response({ error: "Local SPORTS_DB binding unavailable" }, 503);
    const mutation = ["/initialize", "/advance", "/validate", "/rollback"].includes(name);
    if (mutation && request.method !== "POST") {
      return response({ error: "POST required for the local fixture" }, 405);
    }
    try {
      if (name === "/initialize") {
        await db.exec(
          "CREATE TABLE IF NOT EXISTS sportsdb_records(" +
            "record_key TEXT PRIMARY KEY, endpoint TEXT NOT NULL, entity_type TEXT NOT NULL," +
            "source_id TEXT NOT NULL, parent_id TEXT NOT NULL, season TEXT NOT NULL," +
            "payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)",
        );
        await db.batch(
          FIXTURES.map(([id, parent, season, json]) =>
            db
              .prepare(
                "INSERT OR REPLACE INTO sportsdb_records " +
                  "(record_key,endpoint,entity_type,source_id,parent_id,season,payload_json,updated_at) " +
                  "VALUES (?,'events','event_index',?,?,?,?,?)",
              )
              .bind(id, id, parent, season, JSON.stringify(json), "2026-12-06"),
          ),
        );
        await installRoundRollout(db);
        return response({ phase: "building", inserted: FIXTURES.length });
      }
      if (name === "/advance") {
        return response(
          await advanceRoundRollout(db, Number(url.searchParams.get("limit") || "2")),
        );
      }
      if (name === "/validate") {
        return response(await validateRoundRollout(db, { pageSize: 2, maxPages: 20 }));
      }
      if (name === "/rollback") {
        await rollbackRoundRollout(db);
        return response({ phase: "building" });
      }
      if (name === "/read") {
        return response(
          await readImportRoundBatch(db, 20, 0, {
            STADIUM_ROUND_INDEX_READS:
              url.searchParams.get("indexed") === "1" ? "enabled" : undefined,
          }),
        );
      }
      return response({ error: "Unknown local fixture route" }, 404);
    } catch (error) {
      return response({ error: String(error instanceof Error ? error.message : error) }, 400);
    }
  },
};
