/**
 * Applies `catalog-corrections.mjs` to the generated memberships without collecting the sources
 * again. Running it twice changes nothing. Usage: node scripts/catalog-apply-corrections.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import {
  CORRECTED_LEAGUES,
  correctClubs,
  correctName,
  correctOrigin,
  parseClubs,
  writeClubs,
} from "./catalog-corrections.mjs";

const FILE = "src/game/data/league-memberships.generated.ts";
const server = await createServer({
  configFile: false,
  appType: "custom",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true },
});
const { LEGACY_LEAGUES } = await server.ssrLoadModule("/src/game/data/leagues.ts");
await server.close();
const named = new Set(LEGACY_LEAGUES.flatMap((l) => l.clubs.map((c) => c.id)));

const text = await readFile(FILE, "utf8");
const start = text.indexOf("= {", text.indexOf("LEAGUE_MEMBERSHIPS")) + 2;
const newline = text.includes("\r\n") ? "\r\n" : "\n";
const end = text.indexOf(`;${newline}export const CATALOG_ALIASES`);
// Seasons are written as constants (S0, S1…) outside the strings.
const records = JSON.parse(text.slice(start, end).replace(/,(S\d+),/g, ',"$1",'));
const seasons = Object.fromEntries(
  [...text.matchAll(/^const (S\d+)=(".*");/gm)].map(([, key, value]) => [JSON.parse(value), key]),
);
let changed = 0;
for (const id of CORRECTED_LEAGUES) records[id] ??= ["", "", ""];
for (const [id, record] of Object.entries(records)) {
  const before = JSON.stringify(record);
  const { source, season } = correctOrigin(id, { source: record[0], season: "" });
  record[0] = source;
  if (season) record[1] = seasons[season];
  if (!record[1]) throw new Error(`Temporada desconhecida em ${id}: ${season}`);
  const rows = correctClubs(id, parseClubs(record[2], id), (club) => named.has(club));
  const clubs = writeClubs(rows, id);
  const name = correctName(id, record[3]);
  record[2] = clubs;
  if (name) record[3] = name;
  if (JSON.stringify(record) !== before) changed++;
}
const body = JSON.stringify(records).replace(/,"(S\d+)",/g, ",$1,");
await writeFile(FILE, text.slice(0, start) + body + text.slice(end));
console.log(`${changed} ligas corrigidas`);
