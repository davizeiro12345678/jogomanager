import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { installRoundIndex, backfillRoundIndexBatch, readRoundPage } from "./round-index.mjs";

class SqliteD1 {
  constructor() {
    this.db = new DatabaseSync(":memory:");
    this.db.exec(
      "CREATE TABLE sportsdb_records (" +
        "record_key TEXT PRIMARY KEY, endpoint TEXT NOT NULL, entity_type TEXT NOT NULL," +
        "source_id TEXT NOT NULL DEFAULT '', parent_id TEXT NOT NULL DEFAULT ''," +
        "season TEXT NOT NULL DEFAULT '', payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)",
    );
  }
  prepare(sql) {
    const statement = this.db.prepare(sql);
    return {
      args: [],
      bind(...args) {
        this.args = args;
        return this;
      },
      async all() {
        return { results: statement.all(...this.args) };
      },
      async run() {
        const result = statement.run(...this.args);
        return { meta: { changes: Number(result.changes) } };
      },
      async first() {
        return statement.get(...this.args) ?? null;
      },
    };
  }
  insert(id, league, season, data, type = "event_index") {
    this.db
      .prepare(
        "INSERT INTO sportsdb_records " +
          "(record_key,endpoint,entity_type,source_id,parent_id,season,payload_json,updated_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, '2026-12-06T00:00:00Z')",
      )
      .run(id, "event_index", type, id, league, season, JSON.stringify(data));
  }
  update(id, data) {
    this.db
      .prepare("UPDATE sportsdb_records SET payload_json=? WHERE record_key=?")
      .run(JSON.stringify(data), id);
  }
  close() {
    this.db.close();
  }
}

const OLD_QUERY =
  "SELECT parent_id, season, CAST(COALESCE(" +
  "json_extract(payload_json, '$.intRound')," +
  "json_extract(payload_json, '$.intRoundNumber')) AS TEXT) AS round_key " +
  "FROM sportsdb_records WHERE entity_type = 'event_index' " +
  "AND COALESCE(json_extract(payload_json, '$.intRound')," +
  "json_extract(payload_json, '$.intRoundNumber')) IS NOT NULL " +
  "GROUP BY parent_id, season, round_key " +
  "ORDER BY parent_id, season, CAST(round_key AS INTEGER), round_key LIMIT ? OFFSET ?";

async function finishBackfill(db, limit = 3) {
  let cursor = 0;
  for (let i = 0; i < 100; i++) {
    const step = await backfillRoundIndexBatch(db, cursor, limit);
    assert.ok(step.cursor >= cursor, "the keyset cursor cannot move backward");
    assert.ok(step.examined <= limit, "backfill must never fetch an unbounded page");
    if (step.complete) return;
    assert.ok(step.cursor > cursor, "non-terminal page must progress");
    cursor = step.cursor;
  }
  assert.fail("backfill did not finish");
}

test("round index returns the exact JSON-derived groups and numeric/text order", async () => {
  const db = new SqliteD1();
  try {
    db.insert("e01", "L1", "2025", { intRound: 1 });
    db.insert("e02", "L1", "2025", { intRoundNumber: "1" });
    db.insert("e03", "L1", "2025", { intRound: "01" });
    db.insert("e04", "L1", "2025", { intRoundNumber: "Quarterfinal" });
    db.insert("e05", "L1", "2025", { intRound: 2 });
    db.insert("e06", "L1", "2025", { intRound: null, intRoundNumber: 3 });
    db.insert("e07", "L1", "2026", { intRound: 2 });
    db.insert("e08", "L2", "2025", { intRound: 2 });
    db.insert("e09", "L1", "2025", { idEvent: "no-round" });
    db.insert("other", "L1", "2025", { intRound: 99 }, "player");
    await installRoundIndex(db);
    await finishBackfill(db, 2);
    for (const offset of [0, 1, 2, 3, 5, 10, 30]) {
      const oldRows = db.db.prepare(OLD_QUERY).all(4, offset);
      const newRows = await readRoundPage(db, 4, offset);
      assert.deepStrictEqual(newRows, oldRows, "offset " + offset);
    }
  } finally {
    db.close();
  }
});

test("rounds remain accurate after duplicate insertion, upsert, removal, and type change", async () => {
  const db = new SqliteD1();
  try {
    await installRoundIndex(db);
    db.insert("x", "A", "2025", { intRound: "01" });
    db.insert("y", "A", "2025", { intRound: "01" });
    db.insert("z", "A", "2025", { intRound: "2" });
    assert.deepStrictEqual(await readRoundPage(db, 20, 0), db.db.prepare(OLD_QUERY).all(20, 0));
    db.update("x", { intRoundNumber: "4" });
    assert.deepStrictEqual(await readRoundPage(db, 20, 0), db.db.prepare(OLD_QUERY).all(20, 0));
    db.db.prepare("DELETE FROM sportsdb_records WHERE record_key='y'").run();
    assert.deepStrictEqual(await readRoundPage(db, 20, 0), db.db.prepare(OLD_QUERY).all(20, 0));
    db.db.prepare("UPDATE sportsdb_records SET entity_type='player' WHERE record_key='z'").run();
    assert.deepStrictEqual(await readRoundPage(db, 20, 0), db.db.prepare(OLD_QUERY).all(20, 0));
    db.db
      .prepare("UPDATE sportsdb_records SET parent_id='B',season='2026' WHERE record_key='x'")
      .run();
    assert.deepStrictEqual(await readRoundPage(db, 20, 0), db.db.prepare(OLD_QUERY).all(20, 0));
    db.update("x", { intRound: null });
    assert.deepStrictEqual(
      await readRoundPage(db, 20, 0),
      [],
      "a vanished final round must be removed",
    );
  } finally {
    db.close();
  }
});

test("live changes during incremental backfill are preserved without reviving deleted rounds", async () => {
  const db = new SqliteD1();
  try {
    for (let i = 0; i < 13; i++) db.insert("ev" + i, "L", "2025", { intRound: i % 4 });
    await installRoundIndex(db);
    const step = await backfillRoundIndexBatch(db, 0, 3);
    assert.equal(step.examined, 3);
    assert.equal(
      Object.hasOwn(step, "inserted"),
      false,
      "trigger side effects must not be reported as direct event insertions",
    );
    assert.ok(Number.isSafeInteger(step.db_changes));
    db.update("ev0", { intRound: "Semifinal" });
    db.db.prepare("DELETE FROM sportsdb_records WHERE record_key='ev1'").run();
    db.insert("new-live", "L", "2025", { intRound: "99" });
    let cursor = step.cursor;
    for (let i = 0; i < 100; i++) {
      const next = await backfillRoundIndexBatch(db, cursor, 4);
      if (next.complete) break;
      cursor = next.cursor;
    }
    assert.deepStrictEqual(await readRoundPage(db, 100, 0), db.db.prepare(OLD_QUERY).all(100, 0));
  } finally {
    db.close();
  }
});

test("tracks the stadium-stewards payload-only upsert contract across restart", async () => {
  const db = new SqliteD1();
  try {
    await installRoundIndex(db);
    await installRoundIndex(db);
    db.insert("upserted", "L5", "2025", { intRound: 3 });
    db.db
      .prepare(
        "INSERT INTO sportsdb_records " +
          "(record_key,endpoint,entity_type,source_id,parent_id,season,payload_json,updated_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(record_key) DO UPDATE SET " +
          "payload_json=excluded.payload_json,updated_at=excluded.updated_at",
      )
      .run(
        "upserted",
        "event_index",
        "event_index",
        "upserted",
        "L5",
        "2025",
        JSON.stringify({ intRoundNumber: "Final" }),
        "2026-12-06T18:00:00Z",
      );
    await finishBackfill(db, 2);
    assert.deepStrictEqual(await readRoundPage(db, 25, 0), db.db.prepare(OLD_QUERY).all(25, 0));
    assert.equal(
      db.db.prepare("SELECT COUNT(*) AS n FROM sportsdb_round_event_keys").get().n,
      1,
      "upsert must replace the old round instead of accumulating copies",
    );
  } finally {
    db.close();
  }
});

test("round ordering query can use the dedicated expression index", async () => {
  const db = new SqliteD1();
  try {
    await installRoundIndex(db);
    for (let n = 0; n < 300; n++) {
      db.insert("e" + n, "L", "2025", { intRound: n });
    }
    const plan = db.db
      .prepare(
        "EXPLAIN QUERY PLAN SELECT parent_id,season,round_key " +
          "FROM sportsdb_round_groups " +
          "ORDER BY parent_id,season,CAST(round_key AS INTEGER),round_key " +
          "LIMIT ? OFFSET ?",
      )
      .all(10, 3);
    assert.ok(
      plan.some((row) => String(row.detail).includes("sportsdb_round_groups_numeric_order")),
      "SQLite should choose the covering round-order index",
    );
  } finally {
    db.close();
  }
});

test("rejects unbounded or invalid page parameters", async () => {
  const db = new SqliteD1();
  try {
    await installRoundIndex(db);
    for (const [limit, offset] of [
      [0, 0],
      [-1, 0],
      [10000, 0],
      [2, -1],
      [1.2, 0],
      ["4", 0],
    ]) {
      await assert.rejects(() => readRoundPage(db, limit, offset), RangeError);
    }
  } finally {
    db.close();
  }
});
