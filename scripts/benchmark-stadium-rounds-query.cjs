const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { performance } = require("node:perf_hooks");
const db = new DatabaseSync(":memory:");
db.exec(
  "PRAGMA journal_mode=OFF; CREATE TABLE sportsdb_records (record_key TEXT PRIMARY KEY, entity_type TEXT, parent_id TEXT, season TEXT, payload_json TEXT); CREATE TABLE sportsdb_event_rounds (parent_id TEXT NOT NULL, season TEXT NOT NULL, round_key TEXT NOT NULL, PRIMARY KEY(parent_id,season,round_key)) WITHOUT ROWID;",
);
const insert = db.prepare(
  "INSERT INTO sportsdb_records (record_key,entity_type,parent_id,season,payload_json) VALUES (?,?,?,?,?)",
);
const add = db.prepare(
  "INSERT OR IGNORE INTO sportsdb_event_rounds (parent_id,season,round_key) VALUES (?,?,?)",
);
const rows = 120000;
db.exec("BEGIN");
for (let i = 0; i < rows; i++) {
  const parent = "L" + String(i % 120).padStart(4, "0");
  const season = String(2020 + (Math.floor(i / 120) % 4)) + "-2027";
  let round = null;
  if (i % 43 !== 0) round = i % 33 === 0 ? "Quarterfinal" : i % 31 === 0 ? "01" : (i % 38) + 1;
  const payload =
    round === null
      ? { idEvent: "E" + i }
      : { idEvent: "E" + i, [i % 2 ? "intRound" : "intRoundNumber"]: round };
  insert.run("event_" + i, "event_index", parent, season, JSON.stringify(payload));
  if (round !== null) add.run(parent, season, String(round));
}
db.exec("COMMIT");
const oldSQL =
  "SELECT parent_id, season, CAST(COALESCE(json_extract(payload_json, '$.intRound'), json_extract(payload_json, '$.intRoundNumber')) AS TEXT) AS round_key FROM sportsdb_records WHERE entity_type = 'event_index' AND COALESCE(json_extract(payload_json, '$.intRound'), json_extract(payload_json, '$.intRoundNumber')) IS NOT NULL GROUP BY parent_id, season, round_key ORDER BY parent_id, season, CAST(round_key AS INTEGER), round_key LIMIT ? OFFSET ?";
const newSQL =
  "SELECT parent_id, season, round_key FROM sportsdb_event_rounds ORDER BY parent_id, season, CAST(round_key AS INTEGER), round_key LIMIT ? OFFSET ?";
const old = db.prepare(oldSQL),
  next = db.prepare(newSQL);
for (const offset of [0, 20, 150, 1000, 2000]) {
  const a = old.all(40, offset),
    b = next.all(40, offset);
  assert.deepStrictEqual(a, b, "Result mismatch at offset " + offset);
}
function median(a) {
  const v = [...a].sort((x, y) => x - y);
  return v[Math.floor(v.length / 2)];
}
function bench(stmt) {
  const samples = [];
  for (let i = 0; i < 3; i++) stmt.all(40, 150);
  for (let i = 0; i < 9; i++) {
    const start = performance.now();
    stmt.all(40, 150);
    samples.push(performance.now() - start);
  }
  return {
    median_ms: +median(samples).toFixed(3),
    min_ms: +Math.min(...samples).toFixed(3),
    max_ms: +Math.max(...samples).toFixed(3),
  };
}
const before = bench(old),
  after = bench(next);
console.log(
  JSON.stringify(
    {
      experiment: "simulated_D1_round_keys_read_only_fixture",
      rows,
      unique_rounds: db.prepare("SELECT COUNT(*) AS n FROM sportsdb_event_rounds").get().n,
      old: before,
      materialized: after,
      median_speedup: Math.round((before.median_ms / Math.max(after.median_ms, 0.001)) * 10) / 10,
      parity: "equal_at_5_offsets",
      limitations:
        "in-memory SQLite on Windows; excludes index-maintenance, backfill, and D1 network and Worker time",
    },
    null,
    2,
  ),
);
db.close();
