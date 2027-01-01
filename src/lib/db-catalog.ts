// Completes the bundled catalogue with what the backend knows: crest, city and
// foundation of the clubs the game ships, and a short list of extra leagues. The
// backend never decides who plays in a bundled league: its snapshot is older and
// would bring back clubs that have already left.
import {
  BUNDLED_LEAGUES,
  CATALOG_ALIASES,
  CLUBS,
  LEAGUES,
  whenLeagueIsMissing,
} from "@/game/data/leagues";
import { loadMoreLeagues, MORE_LEAGUE_IDS } from "@/game/data/more-leagues";
import { retireLeague } from "@/game/data/retired-leagues";
import type { Club, League } from "@/game/types";
import { catalogImageUrl } from "./catalog-media";
import { OFFERED_IMPORTS } from "./db-catalog-leagues";

// v3 kept every imported club: some 5.5 million characters, more than a browser stores.
const CACHE_KEY = "db-catalog-v4";
const OLD_CACHE = /^db-catalog-v[1-3]$/;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const PAGE = 1000;
/** Ids per request: the filter travels in the address, which has a length limit. */
const IDS_PER_REQUEST = 200;
export const CATALOG_EVENT = "db-catalog-updated";

/** Ids the importer gives to competitions the game does not ship. */
const IMPORTED_ID = /^(?:af|sdb)\d+$/;

type LeagueRow = [id: string, name: string, country: string, flag: string, logo: string];
type ClubRow = [
  id: string,
  league: string,
  name: string,
  short: string,
  p: string,
  s: string,
  str: number,
  crest: string,
  city: string,
  country: string,
  founded: number | null,
];
/** `kept` are leagues no longer offered that a career on this device still plays in. */
type Cache = { at: number; leagues: LeagueRow[]; clubs: ClubRow[]; kept: string[] };

const HEX = /^#[0-9a-f]{6}$/i;
let merged = false;
let refreshedAt = 0;
let refreshing: Promise<void> | null = null;
/** Leagues an open career asked for before, or after, the catalogue was read. */
const wanted = new Set<string>();

const bundledIds = new Set([...BUNDLED_LEAGUES.map((league) => league.id), ...MORE_LEAGUE_IDS]);

function clubFrom(row: ClubRow): Club {
  const [id, leagueId, name, short, p, s, str] = row;
  return {
    id,
    name,
    short: short || name.slice(0, 3).toUpperCase(),
    league: leagueId,
    primary: HEX.test(p) ? p : "#1f4fa0",
    secondary: HEX.test(s) ? s : "#ffffff",
    strength: Math.max(40, Math.min(90, Math.round(str || 55))),
    ...metadataFrom(row),
  };
}

function metadataFrom([, , , , , , , crest, city, country, founded]: ClubRow) {
  return {
    crestUrl: catalogImageUrl(crest),
    city: city || undefined,
    country: country || undefined,
    founded:
      typeof founded === "number" && founded >= 1800 && founded <= 2100 ? founded : undefined,
  };
}

function apply(cache: Cache) {
  const kept = new Set(cache.kept);
  const rows = new Map<string, ClubRow[]>();
  for (const row of cache.clubs) {
    const list = rows.get(row[1]);
    if (list) list.push(row);
    else rows.set(row[1], [row]);
    // Enrich identity without changing bundled strengths, ids or memberships. A club that
    // only the backend files under a bundled league stays findable by its id, for careers
    // that began while such clubs were still being added to the league.
    const existing = CLUBS[row[0]];
    if (existing) Object.assign(existing, metadataFrom(row));
    else CLUBS[row[0]] = clubFrom(row);
  }
  const known = new Map(LEAGUES.map((league) => [league.id, league]));
  for (const [id, name, country, flag, logo] of cache.leagues) {
    const existing = known.get(id);
    if (existing) existing.logoUrl = catalogImageUrl(logo) ?? existing.logoUrl;
    if (bundledIds.has(id)) continue;
    const clubs = (rows.get(id) ?? []).map((row) => CLUBS[row[0]]!);
    const offered = OFFERED_IMPORTS.get(id) === clubs.length;
    // An imported league that arrives incomplete would have a season with the wrong size.
    if (!offered && !(kept.has(id) && clubs.length > 1)) continue;
    if (!offered) retireLeague(id);
    if (existing) {
      existing.clubs = clubs;
      continue;
    }
    const league: League = {
      id,
      name,
      country,
      flag: flag || "🏳️",
      clubs,
      catalogStatus: "sourced",
      logoUrl: catalogImageUrl(logo),
    };
    // Before the player's own competitions, whichever arrived first.
    const own = LEAGUES.findIndex((other) => other.id.startsWith("custom-"));
    LEAGUES.splice(own < 0 ? LEAGUES.length : own, 0, league);
    known.set(id, league);
  }
  merged = true;
  refreshedAt = cache.at;
}

function readCache(): Cache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw) as Cache;
    return Number.isFinite(cache.at) &&
      cache.at > 0 &&
      cache.at <= Date.now() &&
      Array.isArray(cache.kept) &&
      cache.kept.every((id) => typeof id === "string") &&
      Array.isArray(cache.leagues) &&
      cache.leagues.every(
        (row) =>
          Array.isArray(row) && row.length === 5 && row.every((value) => typeof value === "string"),
      ) &&
      Array.isArray(cache.clubs) &&
      cache.clubs.length > 0 &&
      cache.clubs.every(
        (row) =>
          Array.isArray(row) &&
          row.length === 11 &&
          row.slice(0, 6).every((value) => typeof value === "string") &&
          Number.isFinite(row[6]) &&
          row.slice(7, 10).every((value) => typeof value === "string") &&
          (row[10] === null || Number.isFinite(row[10])),
      )
      ? cache
      : null;
  } catch {
    return null;
  }
}

function writeCache(cache: Cache) {
  try {
    // The old copies hold up to the whole quota that this one, and the saves, need.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && OLD_CACHE.test(key)) localStorage.removeItem(key);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (error) {
    // The catalogue still works for this visit, but the next one downloads it again.
    console.warn("Catálogo extra não coube neste navegador", error);
  }
}

type ClubSelect = {
  id: string;
  competition_id: string | null;
  name: string;
  short_name: string;
  primary_color: string;
  secondary_color: string;
  strength: number;
  crest_url?: string | null;
  city?: string | null;
  country?: string | null;
  founded?: number | null;
};

async function connect() {
  // A fresh public cache needs neither auth SDK initialization nor another download.
  const mod = await import("@/integrations/supabase/client");
  return Object.hasOwn(mod, "getConfiguredSupabaseClient")
    ? mod.getConfiguredSupabaseClient()
    : mod.supabase;
}
type Client = NonNullable<Awaited<ReturnType<typeof connect>>>;

// Only an empty page proves exhaustion: an operator may configure a row cap
// below PAGE. Independent competition/club keysets walk their primary keys.
async function pages<T extends { id: string }>(
  read: (after: string | undefined) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  const cursors = new Set<string>();
  let after: string | undefined;
  for (let page = 0; page < 2_048; page++) {
    const result = await read(after);
    if (result.error || !result.data) throw new Error("Catálogo indisponível.");
    if (result.data.length === 0) return rows;
    const next = result.data.at(-1)!.id;
    if (!next || cursors.has(next) || rows.length + result.data.length > 100_000)
      throw new Error("Catálogo excedeu o limite seguro de paginação.");
    rows.push(...result.data);
    cursors.add(next);
    after = next;
  }
  throw new Error("Catálogo excedeu o limite seguro de paginação.");
}

/** Reads only the named competitions and their clubs. */
async function fetchLeagues(
  client: Client,
  ids: readonly string[],
  kept: ReadonlySet<string>,
): Promise<Pick<Cache, "leagues" | "clubs">> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_REQUEST)
    chunks.push(ids.slice(i, i + IDS_PER_REQUEST));
  const parts = await Promise.all(
    chunks.map((chunk) =>
      Promise.all([
        pages((after) => {
          const query = client
            .from("competitions")
            .select("id,name,country,flag,logo_url,kind")
            .in("id", chunk)
            .order("id")
            .limit(PAGE);
          return after ? query.gt("id", after) : query;
        }),
        pages<ClubSelect>((after) => {
          const query = client
            .from("clubs")
            .select(
              "id,competition_id,name,short_name,primary_color,secondary_color,strength,crest_url,city,country,founded",
            )
            .in("competition_id", chunk)
            .order("id")
            .limit(PAGE);
          return after ? query.gt("id", after) : query;
        }),
      ]),
    ),
  );
  const leagues: LeagueRow[] = parts
    .flatMap(([competitions]) => competitions)
    // A cup listed by mistake must not become a season; a career already in one stays open.
    .filter((c) => c.kind === "league" || kept.has(c.id))
    .map((c) => [c.id, c.name, c.country, c.flag ?? "", catalogImageUrl(c.logo_url) ?? ""]);
  const clubs: ClubRow[] = parts
    .flatMap(([, rows]) => rows)
    .flatMap((c) =>
      c.competition_id
        ? [
            [
              c.id,
              c.competition_id,
              c.name,
              c.short_name,
              c.primary_color,
              c.secondary_color,
              c.strength,
              catalogImageUrl(c.crest_url) ?? "",
              c.city ?? "",
              c.country ?? "",
              c.founded ?? null,
            ] satisfies ClubRow,
          ]
        : [],
    );
  return { leagues, clubs };
}

async function fetchAll(keep: readonly string[]): Promise<Cache | null> {
  const client = await connect();
  if (!client) return null;
  const kept = new Set(keep);
  const ids = new Set([
    ...bundledIds,
    // Clubs that the backend still files under a league the game has since renamed.
    ...Object.keys(CATALOG_ALIASES),
    ...OFFERED_IMPORTS.keys(),
    ...kept,
  ]);
  const { leagues, clubs } = await fetchLeagues(client, [...ids], kept);
  if (!clubs.length) throw new Error("Catálogo retornou vazio.");
  return { at: Date.now(), leagues, clubs, kept: [...kept] };
}

/** The bundled clubs are already on screen; downloading and parsing thousands
 * of extra rows must not compete with the first paint and input. */
function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    const ric = (globalThis as { requestIdleCallback?: typeof requestIdleCallback })
      .requestIdleCallback;
    if (typeof ric === "function") ric(() => resolve(), { timeout: 2500 });
    else globalThis.setTimeout(resolve, 800);
  });
}

const isLoaded = (id: string) => LEAGUES.some((league) => league.id === id);

/** Applies the cached catalogue at once and refreshes it in the background. */
export function loadDbCatalog(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const cache = readCache();
  if (cache && !merged) apply(cache);
  const complete = [...wanted].every(isLoaded);
  if (complete && merged && Date.now() - refreshedAt < CACHE_TTL_MS) return Promise.resolve();
  if (complete && cache && Date.now() - cache.at < CACHE_TTL_MS) return Promise.resolve();
  refreshing ??= afterFirstPaint()
    // Its clubs must exist before their crests arrive. Without it the rest still works.
    .then(() => loadMoreLeagues().catch(() => undefined))
    .then(() => fetchAll([...new Set([...(cache?.kept ?? []), ...wanted])]))
    .then(async (first) => {
      // A career opened while this was on its way asked for a league that is not in it.
      const late = first && [...wanted].some((id) => !first.kept.includes(id));
      const fresh = late ? ((await fetchAll([...first.kept, ...wanted])) ?? first) : first;
      if (!fresh) return;
      writeCache(fresh);
      apply(fresh);
      window.dispatchEvent(new Event(CATALOG_EVENT));
    })
    .catch((error) => console.warn("Catálogo extra indisponível", error))
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const opening = new Map<string, Promise<boolean>>();
/**
 * Brings back a league that is no longer offered, for the career that plays in it. Resolves to
 * false when it could not be read: the career must then stay closed, because `getLeague` would
 * answer with another league and the season would be saved wrong.
 */
export function ensureImportedLeague(id: string): Promise<boolean> {
  if (isLoaded(id)) return Promise.resolve(true);
  if (typeof window === "undefined" || !IMPORTED_ID.test(id)) return Promise.resolve(false);
  wanted.add(id);
  let pending = opening.get(id);
  if (!pending) {
    pending = (async () => {
      const cached = readCache();
      if (cached && !merged) apply(cached);
      if (isLoaded(id)) return true;
      const client = await connect();
      if (!client) return false;
      const only = await fetchLeagues(client, [id], new Set([id]));
      if (only.clubs.length < 2) return false;
      const base = readCache();
      apply({ ...only, at: refreshedAt, kept: [id] });
      if (base) {
        const others = <T extends [string, ...unknown[]]>(rows: T[], added: T[]) => {
          const ids = new Set(added.map((row) => row[0]));
          return [...rows.filter((row) => !ids.has(row[0])), ...added];
        };
        writeCache({
          at: base.at,
          leagues: others(base.leagues, only.leagues),
          clubs: others(base.clubs, only.clubs),
          kept: [...new Set([...base.kept, id])],
        });
      }
      window.dispatchEvent(new Event(CATALOG_EVENT));
      return isLoaded(id);
    })()
      .catch((error) => {
        console.warn("Liga importada indisponível", id, error);
        return false;
      })
      .finally(() => opening.delete(id));
    opening.set(id, pending);
  }
  return pending;
}

whenLeagueIsMissing((id) => {
  void ensureImportedLeague(id);
});
