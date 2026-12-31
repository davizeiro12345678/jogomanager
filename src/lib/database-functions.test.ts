import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const files = (dir: string, wanted: RegExp): string[] =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((name) => wanted.test(name))
    .map((name) => join(dir, name));

const read = (paths: string[]) => paths.map((path) => readFileSync(path, "utf8")).join("\n");

describe("database functions the server calls", () => {
  const sql = read([
    ...files("drizzle/migrations", /\.sql$/),
    ...files("supabase/migrations", /\.sql$/),
  ]);

  it("are all created by a migration", () => {
    const code = files("src", /\.tsx?$/).filter((path) => !/\.test\.tsx?$/.test(path));
    const called = new Set(
      [...read(code).matchAll(/\.rpc\(\s*"([a-z0-9_]+)"/g)].map((match) => match[1]!),
    );
    expect(called.size).toBeGreaterThan(20);
    const missing = [...called].filter(
      (name) => !new RegExp(`FUNCTION\\s+(?:public\\.)?"?${name}"?\\s*\\(`, "i").test(sql),
    );
    expect(missing).toEqual([]);
  });

  it("keep every drizzle migration in the journal, in order", () => {
    const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8")) as {
      entries: { idx: number; tag: string; when: number }[];
    };
    expect(journal.entries.at(-1)?.tag).toBe(
      files("drizzle/migrations", /^\d{4}_.*\.sql$/)
        .map((path) => path.replace(/^.*[\\/]|\.sql$/g, ""))
        .sort()
        .at(-1),
    );
    const times = journal.entries.map((entry) => entry.when);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
