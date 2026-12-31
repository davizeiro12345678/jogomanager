import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { installRoundIndex, backfillRoundIndexBatch } from "./round-index.mjs";
import { readImportRoundBatch } from "./round-query.mjs";

class D1 {
  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.sqlite.exec(
      "CREATE TABLE sportsdb_records(" +
        "record_key TEXT PRIMARY KEY, endpoint TEXT NOT NULL," +
        "entity_type TEXT NOT NULL, source_id TEXT NOT NULL DEFAULT ''," +
        "parent_id TEXT NOT NULL DEFAULT '', season TEXT NOT NULL DEFAULT ''," +
        "payload_json TEXT NOT NULL, updated_at TEXT NOT NULL)",
    );
  }
  prepare(sql) {
    const stmt = this.sqlite.prepare(sql);
    return {
      params: [],
      bind(...params) {
        this.params = params;
        return this;
      },
      async all() {
        return { results: stmt.all(...this.params) };
      },
      async first() {
        return stmt.get(...this.params) ?? null;
      },
      async run() {
        const result = stmt.run(...this.params);
        return { meta: { changes: Number(result.changes) } };
      },
    };
  }
  add(key, parent, season, round) {
    this.sqlite
      .prepare(
        "INSERT INTO sportsdb_records (" +
          "record_key,endpoint,entity_type,source_id,parent_id,season,payload_json,updated_at)" +
          " VALUES (?,'events','event_index',?,?,?,?,?)",
      )
      .run(key, key, parent, season, JSON.stringify({ intRound: round }), "2026-12-06");
  }
  close() {
    this.sqlite.close();
  }
}

test("without the feature flag always uses the legacy round query", async () => {
  const db = new D1();
  try {
    db.add("a", "L1", "2025", "01");
    db.add("b", "L1", "2025", "2");
    const batch = await readImportRoundBatch(db, 20, 0, {});
    assert.equal(batch.strategy, "legacy");
    assert.deepStrictEqual(
      batch.rows.map((r) => r.round_key),
      ["01", "2"],
    );
    assert.equal(
      db.sqlite
        .prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name='sportsdb_round_groups'")
        .get().n,
      0,
      "disabled mode must not modify the database",
    );
  } finally {
    db.close();
  }
});

test("enabled flag before schema installation safely uses the legacy query", async () => {
  const db = new D1();
  try {
    db.add("a", "L1", "2025", "3");
    const batch = await readImportRoundBatch(db, 20, 0, {
      STADIUM_ROUND_INDEX_READS: "enabled",
    });
    assert.equal(batch.strategy, "legacy");
    assert.equal(batch.rows[0].round_key, "3");
  } finally {
    db.close();
  }
});

test("enabled flag with unfinished backfill stays on the legacy query", async () => {
  const db = new D1();
  try {
    db.add("a", "L1", "2025", "1");
    db.add("b", "L1", "2025", "2");
    await installRoundIndex(db);
    const batch = await readImportRoundBatch(db, 20, 0, {
      STADIUM_ROUND_INDEX_READS: "enabled",
    });
    assert.equal(batch.strategy, "legacy");
    assert.equal(batch.rows.length, 2);
  } finally {
    db.close();
  }
});

test("validated index and explicit flag switch to indexed reads with identical rows", async () => {
  const db = new D1();
  try {
    db.add("a", "L1", "2025", "01");
    db.add("b", "L1", "2025", "2");
    db.add("c", "L1", "2025", "Final");
    await installRoundIndex(db);
    const result = await backfillRoundIndexBatch(db, 0, 10);
    assert.equal(result.complete, true);
    const before = await readImportRoundBatch(db, 10, 0, {});
    db.sqlite
      .prepare("UPDATE sportsdb_round_index_state SET phase='validated' WHERE singleton=1")
      .run();
    const after = await readImportRoundBatch(db, 10, 0, {
      STADIUM_ROUND_INDEX_READS: "enabled",
    });
    assert.equal(after.strategy, "indexed");
    assert.deepStrictEqual(after.rows, before.rows);
    assert.deepStrictEqual(
      (
        await readImportRoundBatch(db, 1, 1, {
          STADIUM_ROUND_INDEX_READS: "enabled",
        })
      ).rows,
      before.rows.slice(1, 2),
    );
  } finally {
    db.close();
  }
});

test("index mode can be rolled back instantly by removing the flag", async () => {
  const db = new D1();
  try {
    db.add("a", "L1", "2025", "1");
    await installRoundIndex(db);
    await backfillRoundIndexBatch(db, 0, 10);
    db.sqlite
      .prepare("UPDATE sportsdb_round_index_state SET phase='validated' WHERE singleton=1")
      .run();
    assert.equal(
      (
        await readImportRoundBatch(db, 10, 0, {
          STADIUM_ROUND_INDEX_READS: "enabled",
        })
      ).strategy,
      "indexed",
    );
    assert.equal((await readImportRoundBatch(db, 10, 0, {})).strategy, "legacy");
  } finally {
    db.close();
  }
});

test("unrecognized flag values cannot activate indexed reads", async () => {
  const db = new D1();
  try {
    db.add("x", "L1", "2025", "3");
    await installRoundIndex(db);
    await backfillRoundIndexBatch(db, 0, 10);
    db.sqlite
      .prepare("UPDATE sportsdb_round_index_state SET phase='validated' WHERE singleton=1")
      .run();
    for (const value of ["true", "1", "yes", "ENABLED", true, 1]) {
      const result = await readImportRoundBatch(db, 10, 0, {
        STADIUM_ROUND_INDEX_READS: value,
      });
      assert.equal(result.strategy, "legacy");
    }
    await installRoundIndex(db);
    assert.equal(
      db.sqlite.prepare("SELECT phase FROM sportsdb_round_index_state WHERE singleton=1").get()
        .phase,
      "validated",
      "idempotent schema initialization must not reset readiness",
    );
  } finally {
    db.close();
  }
});

test("unexpected D1 readiness failures are surfaced, not hidden by heavy fallback", async () => {
  const db = new D1();
  try {
    db.add("x", "L1", "2025", "3");
    const originalPrepare = db.prepare.bind(db);
    db.prepare = (sql) =>
      sql.includes("sportsdb_round_index_state")
        ? {
            first: async () => {
              throw new Error("D1_ERROR: out of memory");
            },
          }
        : originalPrepare(sql);
    await assert.rejects(
      () =>
        readImportRoundBatch(db, 10, 0, {
          STADIUM_ROUND_INDEX_READS: "enabled",
        }),
      /D1_ERROR: out of memory/,
    );
  } finally {
    db.close();
  }
});

test("invalid page bounds are rejected even before the rollout gate", async () => {
  const db = new D1();
  try {
    for (const [limit, offset] of [
      [0, 0],
      [-1, 0],
      [501, 0],
      [1, -1],
      [2.1, 0],
    ]) {
      await assert.rejects(() => readImportRoundBatch(db, limit, offset, {}), RangeError);
    }
  } finally {
    db.close();
  }
});
