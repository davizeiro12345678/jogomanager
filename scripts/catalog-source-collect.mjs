// Public league membership snapshots. Sequential, bounded and resumable;
// API keys, private responses and artwork are never written to the catalog.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { decodeHTML } from "entities";
import { BASE_SOURCES } from "./catalog-sources.mjs";
const dir = path.resolve("verification/catalog-2026-10-02/sources");
await mkdir(dir, { recursive: true });
const SOURCE_ORIGIN = "https://www.thesportsdb.com";
const SAFE_LEAGUE_ID = /^\d+$/;
const SAFE_LEAGUE_PATH = /^\/league\/\d+-[A-Za-z0-9._%-]+$/;

function stripTags(input) {
  let out = "";
  let inTag = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "<") {
      inTag = true;
    } else if (ch === ">") {
      inTag = false;
    } else if (!inTag) {
      out += ch;
    }
  }
  return out;
}

const clean = (s) => decodeHTML(stripTags(s).trim());

function safeLeagueFile(id) {
  if (typeof id !== "string" || !SAFE_LEAGUE_ID.test(id)) {
    throw new Error(`Invalid league id: ${String(id)}`);
  }
  const target = path.resolve(dir, `${id}.json`);
  if (!target.startsWith(`${dir}${path.sep}`)) {
    throw new Error(`Refused path outside catalog sources directory: ${target}`);
  }
  return target;
}

function safeLeagueUrl(leaguePath) {
  if (typeof leaguePath !== "string" || !SAFE_LEAGUE_PATH.test(leaguePath)) {
    throw new Error(`Invalid league path: ${String(leaguePath)}`);
  }
  const url = new URL(leaguePath, SOURCE_ORIGIN);
  if (url.origin !== SOURCE_ORIGIN || url.pathname !== leaguePath) {
    throw new Error(`Unexpected league URL origin or path: ${url.href}`);
  }
  return url.href;
}

const indexPath = path.resolve(dir, "index.json");
let index;
try {
  index = JSON.parse(await readFile(indexPath, "utf8"));
  if (!index.length) throw Error("empty");
} catch {
  const html = await (await fetch("https://www.thesportsdb.com/sport/leagues?all=1")).text();
  index = [...html.matchAll(/href=['"]((?:\.\.)?\/league\/(\d+)-[^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g)]
    .map((m) => ({
      id: m[2],
      path: m[1].replace(/^\.\./, ""),
      name: clean(m[3]).replace(/\s+/g, " "),
    }))
    .filter((x) => x.name);
  index = [...new Map(index.map((x) => [x.id, x])).values()];
  await writeFile(indexPath, JSON.stringify(index, null, 2));
}
const baseline = JSON.parse(
  await readFile("verification/catalog-2026-10-02/baseline.json", "utf8"),
);
const wanted = new Set(baseline.leagues.map((l) => l.id.match(/^[xy](\d+)/)?.[1]).filter(Boolean));
Object.values(BASE_SOURCES).forEach((id) => wanted.add(id));
// First and second divisions whose game identifiers predate the source IDs.
["4683", "5746", "5748", "4952", "4951", "5072"].forEach((id) => wanted.add(id));
const queue = index.filter((x) => wanted.has(x.id));
const limit = Number(process.argv[2] ?? queue.length);
let fetched = 0,
  failures = 0;
for (const x of queue) {
  let outFile;
  try {
    outFile = safeLeagueFile(x.id);
  } catch (e) {
    failures++;
    console.log(`${String(x.id)}: ${e.message}`);
    continue;
  }
  try {
    const cached = JSON.parse(await readFile(outFile, "utf8"));
    if (!cached.teams.length || cached.teams[0].slug) continue;
  } catch {}
  if (fetched >= limit) break;
  try {
    const response = await fetch(safeLeagueUrl(x.path), {
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const html = await response.text();
    const start = html.indexOf("id='teamImages'");
    const section = start < 0 ? "" : html.slice(start, html.indexOf("</table>", start));
    const teams = [
      ...section.matchAll(/href=['"]\/team\/(\d+)-([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/g),
    ].map((m) => ({ id: m[1], slug: decodeURIComponent(m[2]), name: clean(m[3]) }));
    const field = (label) =>
      clean(html.match(new RegExp(`<b>${label}</b><br>(.*?)<br>`))?.[1] ?? "");
    const record = {
      ...x,
      url: response.url,
      retrievedAt: new Date().toISOString(),
      season: field("Current Season"),
      gender: field("Gender"),
      sport: field("Sport"),
      country: field("Country"),
      teams: [...new Map(teams.map((t) => [t.id, t])).values()],
    };
    await writeFile(outFile, JSON.stringify(record, null, 2) + "\n");
    fetched++;
    console.log(`${x.id} ${x.name}: ${record.teams.length} (${record.season}; ${record.gender})`);
  } catch (e) {
    failures++;
    console.log(`${x.id}: ${e.message}`);
  }
  await delay(2200);
}
console.log(JSON.stringify({ fetched, failures, queued: queue.length }));
