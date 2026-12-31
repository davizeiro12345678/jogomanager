// Progressive read adapter for a recovered stadium-stewards importer.
// Default and unvalidated states must preserve the original query.
import { readRoundPage } from "./round-index.mjs";

const LEGACY_ROUNDS_SQL =
  "SELECT parent_id, season, " +
  "CAST(COALESCE(json_extract(payload_json, '$.intRound'), " +
  "json_extract(payload_json, '$.intRoundNumber')) AS TEXT) AS round_key " +
  "FROM sportsdb_records WHERE entity_type = 'event_index' " +
  "AND COALESCE(json_extract(payload_json, '$.intRound'), " +
  "json_extract(payload_json, '$.intRoundNumber')) IS NOT NULL " +
  "GROUP BY parent_id, season, round_key " +
  "ORDER BY parent_id, season, CAST(round_key AS INTEGER), round_key " +
  "LIMIT ? OFFSET ?";

function missingReadinessTable(error) {
  const message = String(error instanceof Error ? error.message : error);
  return /no such table:\s*(?:main\.)?sportsdb_round_index_state/i.test(message);
}

export async function readImportRoundBatch(db, limit, offset, env = {}) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 500 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw new RangeError("Invalid importer round pagination");
  }

  let allowIndexedRead = false;
  if (env?.STADIUM_ROUND_INDEX_READS === "enabled") {
    try {
      const readiness = await db
        .prepare("SELECT phase FROM sportsdb_round_index_state WHERE singleton=1")
        .first();
      allowIndexedRead = readiness?.phase === "validated";
    } catch (error) {
      if (!missingReadinessTable(error)) throw error;
    }
  }

  if (allowIndexedRead) {
    const rows = await readRoundPage(db, limit, offset);
    return { strategy: "indexed", rows };
  }

  const result = await db.prepare(LEGACY_ROUNDS_SQL).bind(limit, offset).all();
  return { strategy: "legacy", rows: result.results ?? [] };
}
