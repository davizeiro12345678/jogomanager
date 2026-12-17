// Experimental standalone sidecar for the stadium-stewards data model.
// Not connected to any production Worker or scheduled import.
const TABLES = [
  "CREATE TABLE IF NOT EXISTS sportsdb_round_event_keys (" +
    "record_key TEXT PRIMARY KEY, parent_id TEXT NOT NULL, " +
    "season TEXT NOT NULL, round_key TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS sportsdb_round_event_scope " +
    "ON sportsdb_round_event_keys(parent_id, season, round_key)",
  "CREATE TABLE IF NOT EXISTS sportsdb_round_groups (" +
    "parent_id TEXT NOT NULL, season TEXT NOT NULL, round_key TEXT NOT NULL," +
    "PRIMARY KEY(parent_id, season, round_key)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS sportsdb_round_index_state (" +
    "singleton INTEGER PRIMARY KEY CHECK(singleton=1), " +
    "phase TEXT NOT NULL CHECK(phase IN ('building','validated')))",
  "INSERT OR IGNORE INTO sportsdb_round_index_state(singleton,phase) " + "VALUES(1,'building')",
  "CREATE INDEX IF NOT EXISTS sportsdb_round_groups_numeric_order " +
    "ON sportsdb_round_groups(parent_id, season, CAST(round_key AS INTEGER), round_key)",
];

const newRound =
  "CAST(COALESCE(json_extract(NEW.payload_json, '$.intRound'), " +
  "json_extract(NEW.payload_json, '$.intRoundNumber')) AS TEXT)";
const storedRound =
  "CAST(COALESCE(json_extract(payload_json, '$.intRound'), " +
  "json_extract(payload_json, '$.intRoundNumber')) AS TEXT)";

const TRIGGERS = [
  // Keep only distinct round groups. A group is removed when its final event disappears.
  "CREATE TRIGGER IF NOT EXISTS sportsdb_round_map_insert " +
    "AFTER INSERT ON sportsdb_round_event_keys BEGIN " +
    "INSERT OR IGNORE INTO sportsdb_round_groups(parent_id,season,round_key) " +
    "VALUES(NEW.parent_id,NEW.season,NEW.round_key); END",
  "CREATE TRIGGER IF NOT EXISTS sportsdb_round_map_delete " +
    "AFTER DELETE ON sportsdb_round_event_keys BEGIN " +
    "DELETE FROM sportsdb_round_groups " +
    "WHERE parent_id=OLD.parent_id AND season=OLD.season AND round_key=OLD.round_key " +
    "AND NOT EXISTS (" +
    "SELECT 1 FROM sportsdb_round_event_keys WHERE parent_id=OLD.parent_id " +
    "AND season=OLD.season AND round_key=OLD.round_key LIMIT 1" +
    "); END",
  "CREATE TRIGGER IF NOT EXISTS sportsdb_round_map_update " +
    "AFTER UPDATE ON sportsdb_round_event_keys BEGIN " +
    "INSERT OR IGNORE INTO sportsdb_round_groups(parent_id,season,round_key) " +
    "VALUES(NEW.parent_id,NEW.season,NEW.round_key); " +
    "DELETE FROM sportsdb_round_groups " +
    "WHERE parent_id=OLD.parent_id AND season=OLD.season AND round_key=OLD.round_key " +
    "AND NOT EXISTS (" +
    "SELECT 1 FROM sportsdb_round_event_keys WHERE parent_id=OLD.parent_id " +
    "AND season=OLD.season AND round_key=OLD.round_key LIMIT 1" +
    "); END",
  "CREATE TRIGGER IF NOT EXISTS sportsdb_source_round_insert " +
    "AFTER INSERT ON sportsdb_records " +
    "WHEN NEW.entity_type='event_index' AND " +
    newRound +
    " IS NOT NULL " +
    "BEGIN INSERT INTO sportsdb_round_event_keys(record_key,parent_id,season,round_key) " +
    "VALUES(NEW.record_key,NEW.parent_id,NEW.season," +
    newRound +
    "); END",
  "CREATE TRIGGER IF NOT EXISTS sportsdb_source_round_update " +
    "AFTER UPDATE OF payload_json,entity_type,parent_id,season,record_key ON sportsdb_records " +
    "WHEN (OLD.entity_type='event_index' OR NEW.entity_type='event_index') " +
    "AND (OLD.entity_type IS NOT NEW.entity_type " +
    "OR OLD.payload_json IS NOT NEW.payload_json " +
    "OR OLD.parent_id IS NOT NEW.parent_id " +
    "OR OLD.season IS NOT NEW.season " +
    "OR OLD.record_key IS NOT NEW.record_key) " +
    "BEGIN " +
    "DELETE FROM sportsdb_round_event_keys WHERE record_key=OLD.record_key; " +
    "INSERT INTO sportsdb_round_event_keys(record_key,parent_id,season,round_key) " +
    "SELECT NEW.record_key,NEW.parent_id,NEW.season," +
    newRound +
    " " +
    "WHERE NEW.entity_type='event_index' AND " +
    newRound +
    " IS NOT NULL; " +
    "END",
  "CREATE TRIGGER IF NOT EXISTS sportsdb_source_round_delete " +
    "AFTER DELETE ON sportsdb_records WHEN OLD.entity_type='event_index' BEGIN " +
    "DELETE FROM sportsdb_round_event_keys WHERE record_key=OLD.record_key; END",
];

export async function installRoundIndex(db) {
  // Run this once in a controlled migration. Each statement is independently safe to rerun.
  for (const sql of TABLES) await db.prepare(sql).run();
  for (const sql of TRIGGERS) await db.prepare(sql).run();
}

export async function backfillRoundIndexBatch(db, cursor = 0, limit = 250) {
  if (
    !Number.isSafeInteger(cursor) ||
    cursor < 0 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 1000
  ) {
    throw new RangeError("Invalid round-index backfill pagination");
  }
  // Keyset page bounds the source read even when the source table is large.
  const page = await db
    .prepare(
      "SELECT rowid AS source_rowid FROM sportsdb_records " +
        "WHERE rowid > ? ORDER BY rowid LIMIT ?",
    )
    .bind(cursor, limit)
    .all();
  const rows = page.results || [];
  if (!rows.length) return { cursor, examined: 0, db_changes: 0, complete: true };
  const nextCursor = Number(rows[rows.length - 1].source_rowid);
  const result = await db
    .prepare(
      "INSERT INTO sportsdb_round_event_keys" +
        "(record_key,parent_id,season,round_key) " +
        "SELECT record_key,parent_id,season," +
        storedRound +
        " " +
        "FROM sportsdb_records WHERE rowid > ? AND rowid <= ? " +
        "AND entity_type='event_index' AND " +
        storedRound +
        " IS NOT NULL " +
        "ON CONFLICT(record_key) DO NOTHING",
    )
    .bind(cursor, nextCursor)
    .run();
  return {
    cursor: nextCursor,
    examined: rows.length,
    // D1 counts trigger writes here; this is not the number of inserted events.
    db_changes: Number(result.meta?.changes) || 0,
    complete: rows.length < limit,
  };
}

export async function readRoundPage(db, limit, offset) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 500 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  ) {
    throw new RangeError("Invalid round-index page parameters");
  }
  const result = await db
    .prepare(
      "SELECT parent_id,season,round_key FROM sportsdb_round_groups " +
        "ORDER BY parent_id,season,CAST(round_key AS INTEGER),round_key LIMIT ? OFFSET ?",
    )
    .bind(limit, offset)
    .all();
  return result.results || [];
}
