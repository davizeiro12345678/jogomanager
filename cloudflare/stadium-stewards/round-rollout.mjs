// Staging-only orchestration for the already-tested round-index sidecar.
// No remote Cloudflare APIs, triggers, cron schedules or production bindings are used.
import { backfillRoundIndexBatch, installRoundIndex, readRoundPage } from "./round-index.mjs";
import { readImportRoundBatch } from "./round-query.mjs";

const PROGRESS_TABLE =
  "CREATE TABLE IF NOT EXISTS sportsdb_round_rollout_progress (" +
  "singleton INTEGER PRIMARY KEY CHECK(singleton=1)," +
  "cursor INTEGER NOT NULL DEFAULT 0 CHECK(cursor>=0)," +
  "complete INTEGER NOT NULL DEFAULT 0 CHECK(complete IN (0,1)))";

function boundedPositiveInteger(value, label, maximum) {
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum) {
    throw new RangeError("Invalid " + label + "; expected integer between 1 and " + maximum);
  }
}

async function readProgress(db) {
  const record = await db
    .prepare("SELECT cursor,complete FROM sportsdb_round_rollout_progress WHERE singleton=1")
    .first();
  if (
    !record ||
    !Number.isSafeInteger(record.cursor) ||
    record.cursor < 0 ||
    (record.complete !== 0 && record.complete !== 1)
  ) {
    throw new Error("Round rollout progress missing or corrupt; install the staging schema");
  }
  return record;
}

// Schema creation is explicit; never call from a normal HTTP request.
export async function installRoundRollout(db) {
  await installRoundIndex(db);
  await db.prepare(PROGRESS_TABLE).run();
  await db
    .prepare(
      "INSERT OR IGNORE INTO sportsdb_round_rollout_progress(singleton,cursor,complete) " +
        "VALUES(1,0,0)",
    )
    .run();
}

// The source insert is idempotent, so a crash between insert and cursor checkpoint
// may replay a page without reviving removed records.
export async function advanceRoundRollout(db, limit = 250) {
  boundedPositiveInteger(limit, "batch size", 1000);
  const prior = await readProgress(db);
  if (prior.complete === 1) {
    return {
      cursor: prior.cursor,
      examined: 0,
      db_changes: 0,
      complete: true,
      alreadyComplete: true,
    };
  }

  const step = await backfillRoundIndexBatch(db, prior.cursor, limit);
  const result = await db
    .prepare(
      "UPDATE sportsdb_round_rollout_progress SET cursor=?,complete=? " +
        "WHERE singleton=1 AND cursor=? AND complete=0",
    )
    .bind(step.cursor, step.complete ? 1 : 0, prior.cursor)
    .run();
  if (Number(result.meta?.changes) !== 1) {
    throw new Error("Concurrent round rollout detected: cursor checkpoint conflict");
  }
  return { ...step, alreadyComplete: false };
}

function exactRoundRowsMatch(legacy, indexed) {
  if (legacy.length !== indexed.length) return false;
  for (let i = 0; i < legacy.length; i++) {
    for (const key of ["parent_id", "season", "round_key"]) {
      if (legacy[i][key] !== indexed[i][key]) return false;
    }
  }
  return true;
}

// Run ONLY on isolated staging with imports paused. Pagination compares every
// ordered group including string round keys such as '01' and named finals.
// A failed comparison never changes the readiness flag.
export async function validateRoundRollout(db, { pageSize = 100, maxPages = 2000 } = {}) {
  boundedPositiveInteger(pageSize, "validation page size", 500);
  boundedPositiveInteger(maxPages, "validation page limit", 20000);
  const before = await readProgress(db);
  if (before.complete !== 1) throw new Error("Round rollout backfill incomplete");

  let groups = 0;
  let pages = 0;
  let complete = false;
  for (let p = 0; p < maxPages; p++) {
    const offset = p * pageSize;
    const [legacy, indexed] = await Promise.all([
      readImportRoundBatch(db, pageSize, offset, {}),
      readRoundPage(db, pageSize, offset),
    ]);
    if (!exactRoundRowsMatch(legacy.rows, indexed)) {
      throw new Error("Round index parity mismatch at page " + p + " (offset " + offset + ")");
    }
    groups += legacy.rows.length;
    pages += 1;
    if (legacy.rows.length < pageSize) {
      complete = true;
      break;
    }
  }
  if (!complete) throw new Error("Round index validation page limit exceeded");

  const after = await readProgress(db);
  if (after.cursor !== before.cursor || after.complete !== 1) {
    throw new Error("Round rollout changed during validation; retry with imports paused");
  }
  await db
    .prepare(
      "UPDATE sportsdb_round_index_state SET phase='validated' " +
        "WHERE singleton=1 AND phase='building'",
    )
    .run();
  const readiness = await db
    .prepare("SELECT phase FROM sportsdb_round_index_state WHERE singleton=1")
    .first();
  if (readiness?.phase !== "validated") {
    throw new Error("Round index readiness could not be verified");
  }

  return { groups, pages, cursor: after.cursor, phase: "validated" };
}

// Reversible read switch: triggers and data are retained, so no DROP or data loss.
export async function rollbackRoundRollout(db) {
  await db
    .prepare("UPDATE sportsdb_round_index_state SET phase='building' WHERE singleton=1")
    .run();
}
