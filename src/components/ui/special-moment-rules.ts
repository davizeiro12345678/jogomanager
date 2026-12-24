/**
 * When a special moment happens. Everything comes from what the career already
 * saved: no draw, no new field and nothing written back to the save. What this
 * device has already shown is kept apart, in its own entry of the browser.
 */
import type { CareerState } from "@/game/types";

export type MomentKind = "goal" | "win" | "signing" | "promotion" | "title";

export interface Moment {
  /** The same event always has the same id, on every load and every device. */
  id: string;
  kind: MomentKind;
  /** The week it belongs to: only news for whoever was here in that week. */
  week?: number;
  values: Readonly<Record<string, string | number>>;
}

/** Rarest first: when several arrive together only the first one is shown. */
const RARITY: readonly MomentKind[] = ["title", "promotion", "signing", "win", "goal"];

export type MomentSource = Pick<
  CareerState,
  | "season"
  | "round"
  | "clubId"
  | "leagueId"
  | "news"
  | "trophies"
  | "matchLog"
  | "players"
  | "financeLedger"
>;

/** One growing number for the week the career is in. */
export const careerWeek = ({ season, round }: Pick<CareerState, "season" | "round">) =>
  season * 1000 + round;

/**
 * The moments the career is living now. An old title stays in the trophy room;
 * here it counts during its own season and in the first week of the next one,
 * which is where the season's last match leaves the save.
 */
export function careerMoments(
  career: MomentSource,
  names: { club: (id: string) => string; league: (id: string) => string },
): Moment[] {
  const { season, round } = career;
  const turned = (past: number) => past === season - 1 && round <= 1;
  const moments: Moment[] = [];

  const rise = career.news.find(({ id }) => id.startsWith("subiu-"));
  const upper = rise && turned(rise.season) ? names.league(career.leagueId) : null;
  if (rise && upper)
    moments.push({ id: `promotion:${rise.season}`, kind: "promotion", values: { name: upper } });

  const title = career.trophies.at(-1);
  if (title && (title.season === season || turned(title.season)))
    moments.push({
      id: `title:${title.season}:${title.name}`,
      kind: "title",
      // The champion of a lower division goes up too, and only one card is shown.
      values: { name: title.name, season: title.season, ...(upper && { league: upper }) },
    });

  // The two markets write different news, but the same line in the ledger.
  const line = `signing-${career.clubId}-${season}-`;
  const signing = career.financeLedger?.find(({ id }) => id.startsWith(line));
  const key = signing?.id.slice(line.length) ?? "";
  const signed = career.players[key] ?? career.players[`real-${key}`];
  if (signing && signed && signing.round === round)
    moments.push({
      id: `signing:${season}:${round}:${signed.id}`,
      kind: "signing",
      values: { name: signed.name },
    });

  const match = career.matchLog?.[0];
  if (
    match &&
    match.gf > match.ga &&
    ((match.season === season && match.round >= round - 1) || turned(match.season))
  )
    moments.push({
      id: `win:${match.season}:${match.round}:${match.comp}:${match.opponentId}`,
      kind: "win",
      week: careerWeek(match),
      values: { gf: match.gf, ga: match.ga, name: names.club(match.opponentId) },
    });
  return moments;
}

const STORAGE_KEY = "manager3d.moments.v1";
/** Stories remembered (careers and matches), and events of each one. */
const STORIES = 12;
const EVENTS = 40;

type Seen = Record<string, { at: number; ids: string[] }>;

function readSeen(storage: Pick<Storage, "getItem">): Seen {
  try {
    const saved: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? (saved as Seen) : {};
  } catch {
    return {};
  }
}

/**
 * The moment to show now, or null. It is noted as seen before it is shown, so a
 * reload in the middle never repeats it.
 *
 *  - the first time a story is opened here only marks the starting point: its
 *    past is not news;
 *  - a story that went back in time (an older copy, or a new one with the same
 *    name) starts again from where it is;
 *  - a win is told to whoever was here in its week, not after a simulated run.
 */
export function claimMoment(
  storage: Pick<Storage, "getItem" | "setItem">,
  story: string,
  at: number,
  moments: readonly Moment[],
): Moment | null {
  const seen = readSeen(storage);
  const last = seen[story];
  const known = Array.isArray(last?.ids) && typeof last.at === "number" ? last : null;
  const fresh = moments.filter(({ id }) => !known?.ids.includes(id));
  if (known?.at === at && !fresh.length) return null;
  const { [story]: _, ...others } = seen;
  const restarted = !known || at < known.at;
  // What is still current stays remembered, however much has happened since.
  const current = moments.map(({ id }) => id);
  const ids = [...new Set([...current, ...(restarted ? [] : known.ids)])].slice(0, EVENTS);
  try {
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...Object.fromEntries(Object.entries(others).slice(1 - STORIES)),
        [story]: { at, ids },
      }),
    );
  } catch {
    // Without a memory it could repeat on every load: better not to show it.
    return null;
  }
  if (restarted) return null;
  return (
    fresh
      .filter(({ week }) => week === undefined || week === known.at)
      .sort((a, b) => RARITY.indexOf(a.kind) - RARITY.indexOf(b.kind))[0] ?? null
  );
}
