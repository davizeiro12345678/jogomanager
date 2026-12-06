import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  installRoundRollout,
  advanceRoundRollout,
  validateRoundRollout,
  rollbackRoundRollout,
} from "./round-rollout.mjs";
import { readImportRoundBatch } from "./round-query.mjs";

class TestD1 {
  constructor(file = ":memory:") {
    this.sqlite = new DatabaseSync(file);
    this.sqlite.exec(
      "CREATE TABLE IF NOT EXISTS sportsdb_records(" +
        "record_key TEXT PRIMARY KEY,endpoint TEXT NOT NULL,entity_type TEXT NOT NULL," +
        "source_id TEXT NOT NULL,parent_id TEXT NOT NULL,season TEXT NOT NULL," +
        "payload_json TEXT NOT NULL,updated_at TEXT NOT NULL)",
    );
  }
  prepare(sql) {
    const statement = this.sqlite.prepare(sql);
    return {
      args: [],
      bind(...args) {
        this.args = args;
        return this;
      },
      async all() {
        return { results: statement.all(...this.args) };
      },
      async first() {
        return statement.get(...this.args) ?? null;
      },
      async run() {
        const result = statement.run(...this.args);
        return { meta: { changes: Number(result.changes) } };
      },
    };
  }
  add(id, league, season, round) {
    this.sqlite
      .prepare(
        "INSERT INTO sportsdb_records " +
          "(record_key,endpoint,entity_type,source_id,parent_id,season,payload_json,updated_at)" +
          " VALUES (?,'events','event_index',?,?,?,?,?)",
      )
      .run(id, id, league, season, JSON.stringify({ intRound: round }), "2026-12-06");
  }
  phase() {
    return this.sqlite
      .prepare("SELECT phase FROM sportsdb_round_index_state WHERE singleton=1")
      .get()?.phase;
  }
  progress() {
    return this.sqlite
      .prepare("SELECT cursor,complete FROM sportsdb_round_rollout_progress WHERE singleton=1")
      .get();
  }
  close() {
    this.sqlite.close();
  }
}

test("durable cursor resumes after process restart and activates only after parity validation", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "pr179-rollout-"));
  const file = path.join(dir, "rounds.sqlite");
  try {
    let db = new TestD1(file);
    for (let i = 0; i < 5; i++) {
      db.add("item-" + i, "LEAGUE", "2025", i % 3);
    }
    await installRoundRollout(db);
    assert.equal(db.phase(), "building");
    const first = await advanceRoundRollout(db, 2);
    assert.equal(first.examined, 2);
    assert.equal(first.complete, false);
    assert.equal(db.progress().cursor, first.cursor);
    await assert.rejects(() => validateRoundRollout(db), /incomplete/i);
    assert.equal(db.phase(), "building");
    db.close();

    db = new TestD1(file);
    try {
      assert.equal(db.progress().cursor, first.cursor);
      const second = await advanceRoundRollout(db, 2);
      assert.equal(second.examined, 2);
      while (!db.progress().complete) await advanceRoundRollout(db, 2);
      const before = await readImportRoundBatch(db, 20, 0, {});
      const proof = await validateRoundRollout(db, { pageSize: 2, maxPages: 20 });
      assert.equal(proof.groups, before.rows.length);
      assert.equal(db.phase(), "validated");
      const after = await readImportRoundBatch(db, 20, 0, {
        STADIUM_ROUND_INDEX_READS: "enabled",
      });
      assert.equal(after.strategy, "indexed");
      assert.deepStrictEqual(after.rows, before.rows);
      assert.equal((await advanceRoundRollout(db, 2)).alreadyComplete, true);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("same number of groups with different values cannot activate an index", async () => {
  const db = new TestD1();
  try {
    db.add("a", "L", "2025", "01");
    db.add("b", "L", "2025", "2");
    await installRoundRollout(db);
    await advanceRoundRollout(db, 20);
    db.sqlite
      .prepare("UPDATE sportsdb_round_groups SET round_key='wrong' WHERE round_key='01'")
      .run();
    await assert.rejects(() => validateRoundRollout(db), /mismatch/i);
    assert.equal(db.phase(), "building");
  } finally {
    db.close();
  }
});

test("a crash after idempotent backfill, before checkpoint, can safely retry", async () => {
  const db = new TestD1();
  try {
    for (let i = 0; i < 4; i++) db.add("x" + i, "L", "2026", i);
    await installRoundRollout(db);
    const originalPrepare = db.prepare.bind(db);
    let failOnce = true;
    db.prepare = (sql) => {
      if (failOnce && sql.startsWith("UPDATE sportsdb_round_rollout_progress SET")) {
        failOnce = false;
        throw new Error("simulated process crash before saving checkpoint");
      }
      return originalPrepare(sql);
    };
    await assert.rejects(() => advanceRoundRollout(db, 3), /process crash/i);
    assert.equal(db.progress().cursor, 0);
    await advanceRoundRollout(db, 3);
    await advanceRoundRollout(db, 3);
    assert.equal(db.progress().complete, 1);
    await validateRoundRollout(db);
    assert.equal(db.phase(), "validated");
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) n FROM sportsdb_round_event_keys").get().n, 4);
  } finally {
    db.close();
  }
});

test("rollback only disables indexed reads; no source data is deleted", async () => {
  const db = new TestD1();
  try {
    db.add("a", "L", "2026", "Final");
    await installRoundRollout(db);
    await advanceRoundRollout(db);
    await validateRoundRollout(db);
    assert.equal(
      (await readImportRoundBatch(db, 10, 0, { STADIUM_ROUND_INDEX_READS: "enabled" })).strategy,
      "indexed",
    );
    await rollbackRoundRollout(db);
    assert.equal(db.phase(), "building");
    assert.equal(
      (await readImportRoundBatch(db, 10, 0, { STADIUM_ROUND_INDEX_READS: "enabled" })).strategy,
      "legacy",
    );
    assert.equal(db.sqlite.prepare("SELECT COUNT(*) n FROM sportsdb_records").get().n, 1);
  } finally {
    db.close();
  }
});

test("validation page cap and invalid input fail closed before enabling", async () => {
  const db = new TestD1();
  try {
    for (let i = 0; i < 8; i++) db.add("x" + i, "L", "2026", i);
    await installRoundRollout(db);
    await assert.rejects(() => advanceRoundRollout(db, 0), RangeError);
    await advanceRoundRollout(db, 20);
    await assert.rejects(
      () => validateRoundRollout(db, { pageSize: 1, maxPages: 2 }),
      /page limit/i,
    );
    await assert.rejects(() => validateRoundRollout(db, { pageSize: 501 }), RangeError);
    assert.equal(db.phase(), "building");
  } finally {
    db.close();
  }
});
