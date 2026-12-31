/**
 * Applies `catalog-corrections.mjs` to the generated memberships without collecting the sources
 * again. Running it twice changes nothing. Usage: node scripts/catalog-apply-corrections.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { createServer } from "vite";
import { correctClubs, parseClubs, writeClubs } from "./catalog-corrections.mjs";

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
const end = text.indexOf(
  ";\nexport const CATALOG_ALIASES".replace("\n", text.includes("\r\n") ? "\r\n" : "\n"),
);
// Seasons are written as constants (S0, S1…) outside the strings.
const records = JSON.parse(text.slice(start, end).replace(/,(S\d+),/g, ',"$1",'));
let changed = 0;
for (const [id, record] of Object.entries(records)) {
  const clubs = writeClubs(correctClubs(id, parseClubs(record[2]), (club) => named.has(club)));
  if (clubs !== record[2]) changed++;
  record[2] = clubs;
}
const body = JSON.stringify(records).replace(/,"(S\d+)",/g, ",$1,");
await writeFile(FILE, text.slice(0, start) + body + text.slice(end));
console.log(`${changed} ligas corrigidas`);
