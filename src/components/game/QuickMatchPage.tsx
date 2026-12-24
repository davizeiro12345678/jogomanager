import { Link } from "@tanstack/react-router";
import { Play, Shuffle, ArrowLeftRight } from "lucide-react";
import {
  type CSSProperties,
  lazy,
  memo,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import AccessibilitySettings from "@/components/accessibility/AccessibilitySettings";
import { Crest } from "@/components/game/Crest";
import { Flag } from "@/components/game/Flag";
import { MatchLoading } from "@/components/game/MatchLoading";
import type { Club, League } from "@/game/types";
import { randomQuickMatchPair, selectableQuickMatchClubs } from "@/game/quick-match-selection";
import type { Difficulty } from "@/game/quickMatch";
import { loadQuickLive } from "@/game/quick-match-entry";
import {
  DEFAULT_QUICK_MATCH_LEAGUE,
  preloadQuickMatchCatalog,
  quickMatchLeagueGroups,
  quickMatchLeagueOptionLabel,
  QUICK_MATCH_LEAGUE_DIRECTORY,
  type QuickMatchLeagueGroup,
} from "@/game/quick-match-catalog";
import { RefereeWhistle } from "@/game/referee-whistle";
import { refereeWhistleMessages } from "@/i18n/referee-whistle";
import { featureMessages } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { quickMatchStrengthMessages } from "@/i18n/quick-match-strength";
import { existingCareerAnalyticsId } from "@/lib/career-analytics-id";

const QuickLive = lazy(loadQuickLive);
const preloadQuickLive = () => loadQuickLive().catch(() => undefined);
const DIFFS: Difficulty[] = ["facil", "normal", "dificil"];
// Keep the native action disabled during SSR and until its event handlers exist.
const subscribeHydration = () => () => {};
const serverHydrated = () => false;
const clientHydrated = () => true;

const SWAP_TEAMS = {
  pt: { label: "Inverter times" },
  en: { label: "Swap teams" },
  es: { label: "Intercambiar equipos" },
};

export function QuickMatchPage() {
  const { t, lang } = useT();
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const [leagueId, setLeagueId] = useState(DEFAULT_QUICK_MATCH_LEAGUE.id);
  const [league, setLeague] = useState<League>(DEFAULT_QUICK_MATCH_LEAGUE);
  const [myClub, setMyClub] = useState(DEFAULT_QUICK_MATCH_LEAGUE.clubs[0]!.id);
  const [oppClub, setOppClub] = useState(DEFAULT_QUICK_MATCH_LEAGUE.clubs[1]!.id);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [started, setStarted] = useState(false);
  const startButton = useRef<HTMLButtonElement>(null);
  const restoreStartFocus = useRef(false);
  useLayoutEffect(() => {
    if (!started && restoreStartFocus.current && startButton.current) {
      restoreStartFocus.current = false;
      startButton.current.focus();
    }
  }, [started]);
  const [seed, setSeed] = useState(() => `quick-${Date.now()}`);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const catalogRequest = useRef(0);
  const [whistleEnabled, setWhistleEnabled] = useState(false);
  const whistle = useRef<RefereeWhistle | null>(null);
  useEffect(
    () => () => {
      whistle.current?.dispose();
      whistle.current = null;
    },
    [],
  );

  async function chooseLeague(id: string) {
    const request = ++catalogRequest.current;
    setCatalogError(false);
    setLeagueId(id);
    if (id === league.id) {
      setCatalogLoading(false);
      return;
    }
    setCatalogLoading(true);
    try {
      const { getLeague, CLUBS } = await preloadQuickMatchCatalog();
      if (request !== catalogRequest.current) return;
      const catalogLeague = getLeague(id);
      if (catalogLeague.id !== id) throw new Error("Selected league was not found.");
      const clubs = selectableQuickMatchClubs(catalogLeague.clubs, CLUBS);
      const pair = randomQuickMatchPair(clubs);
      if (!pair) throw new Error("Selected league needs two identified clubs.");
      setLeague({ ...catalogLeague, clubs });
      setMyClub(pair.home.id);
      setOppClub(pair.away.id);
    } catch {
      if (request === catalogRequest.current) {
        setCatalogError(true);
        setLeagueId(league.id);
      }
    } finally {
      if (request === catalogRequest.current) setCatalogLoading(false);
    }
  }

  async function randomize() {
    const request = ++catalogRequest.current;
    setCatalogError(false);
    setCatalogLoading(true);
    try {
      const { LEAGUES, CLUBS } = await preloadQuickMatchCatalog();
      if (request !== catalogRequest.current) return;
      const candidates = LEAGUES.flatMap((candidate) => {
        const clubs = selectableQuickMatchClubs(candidate.clubs, CLUBS);
        return clubs.length >= 2 ? [{ league: candidate, clubs }] : [];
      });
      const candidate = candidates[Math.floor(Math.random() * candidates.length)];
      if (!candidate) throw new Error("No league with two identified clubs is available.");
      const pair = randomQuickMatchPair(candidate.clubs);
      if (!pair) throw new Error("No distinct club pair is available.");
      setLeague({ ...candidate.league, clubs: candidate.clubs });
      setLeagueId(candidate.league.id);
      setMyClub(pair.home.id);
      setOppClub(pair.away.id);
    } catch {
      if (request === catalogRequest.current) setCatalogError(true);
    } finally {
      if (request === catalogRequest.current) setCatalogLoading(false);
    }
  }

  if (started) {
    return (
      <main>
        <Suspense fallback={<MatchLoading />}>
          <QuickLive
            myId={myClub}
            oppId={oppClub}
            difficulty={difficulty}
            seed={seed}
            whistle={whistle.current}
            onExit={() => {
              whistle.current?.dispose();
              whistle.current = null;
              setSeed(`quick-${Date.now()}`);
              restoreStartFocus.current = true;
              setStarted(false);
            }}
          />
        </Suspense>
      </main>
    );
  }

  const leagueGroups = quickMatchLeagueGroups(lang);
  const swapLabel = featureMessages(lang, SWAP_TEAMS).label;
  const home = league.clubs.find((c) => c.id === myClub);
  const away = league.clubs.find((c) => c.id === oppClub);
  const selectedLeagueSummary =
    QUICK_MATCH_LEAGUE_DIRECTORY.find((entry) => entry.id === leagueId) ?? league;

  return (
    <main className="jm-quick min-h-dvh bg-background px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        {/* Keep the reading control in its column when the detected language
            changes the title width; reserve the mobile title's two lines. */}
        <div className="jm-quick-title grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4">
          <div>
            <div className="jm-duel-score" aria-live="polite" aria-atomic="true">
              {home?.short} <span>×</span> {away?.short}
            </div>
            <h1 className="min-h-[2lh] font-display text-4xl uppercase tracking-wide sm:min-h-0">
              {t("quick.title")}
            </h1>
          </div>
          <AccessibilitySettings />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t("quick.description")}</p>

        {/* The small directory stays SSR-visible; club data loads after interaction. */}
        <div className="mt-6 max-w-xl">
          <label htmlFor="quick-league" className="mb-2 block text-sm font-semibold">
            {t("nav.league")}
          </label>
          <div className="flex items-center gap-3">
            <Flag
              league={selectedLeagueSummary.id}
              country={selectedLeagueSummary.country}
              size={24}
            />
            <select
              id="quick-league"
              value={leagueId}
              onChange={(event) => void chooseLeague(event.target.value)}
              onPointerEnter={() => void preloadQuickMatchCatalog().catch(() => undefined)}
              onFocus={() => void preloadQuickMatchCatalog().catch(() => undefined)}
              disabled={catalogLoading}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <LeagueOptions groups={leagueGroups} />
            </select>
          </div>
        </div>

        {catalogLoading ? (
          <div
            className="mt-6 grid min-h-56 place-items-center rounded-2xl border border-border/60 surface-card"
            aria-busy="true"
          >
            <p role="status" className="text-sm text-muted-foreground">
              {t("common.loading")}
            </p>
          </div>
        ) : (
          <>
            {catalogError && (
              <p className="mt-4 text-sm text-destructive" role="alert">
                {t("screen.error")}
              </p>
            )}
            <div className="jm-duel mt-5 grid items-center">
              <TeamPicker
                title={t("quick.home")}
                clubs={league.clubs}
                value={myClub}
                onChange={setMyClub}
                disabled={oppClub}
              />
              <button
                type="button"
                className="jm-exchange"
                aria-label={swapLabel}
                title={swapLabel}
                onClick={() => {
                  setMyClub(oppClub);
                  setOppClub(myClub);
                }}
              >
                <ArrowLeftRight size={19} aria-hidden="true" />
              </button>
              <TeamPicker
                title={t("quick.away")}
                clubs={league.clubs}
                value={oppClub}
                onChange={setOppClub}
                disabled={myClub}
              />
            </div>
          </>
        )}

        <p className="mt-3 text-xs text-muted-foreground">{t("quick.hint")}</p>
        <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:flex sm:flex-wrap sm:items-center">
          <div className="grid grid-cols-3 gap-2 sm:flex">
            {DIFFS.map((difficultyOption) => (
              <button
                key={difficultyOption}
                onClick={() => setDifficulty(difficultyOption)}
                aria-pressed={difficulty === difficultyOption}
                className={`min-h-11 rounded-lg border px-3 py-2 font-display text-xs uppercase tracking-wide ${
                  difficulty === difficultyOption
                    ? "border-primary bg-primary/15"
                    : "border-border surface-card text-muted-foreground"
                }`}
              >
                {t(
                  difficultyOption === "facil"
                    ? "quick.easy"
                    : difficultyOption === "dificil"
                      ? "quick.hard"
                      : "quick.normal",
                )}
              </button>
            ))}
          </div>
          <button
            onClick={() => void randomize()}
            disabled={catalogLoading}
            className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border surface-card px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Shuffle size={14} aria-hidden="true" /> {t("quick.random")}
          </button>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={whistleEnabled}
              onChange={(e) => setWhistleEnabled(e.target.checked)}
            />
            {refereeWhistleMessages(lang).label}
          </label>
          <button
            ref={startButton}
            onClick={() => {
              whistle.current?.dispose();
              whistle.current = whistleEnabled ? RefereeWhistle.create() : null;
              setStarted(true);
              const careerId = existingCareerAnalyticsId();
              window.__lovableEvents?.track?.("project.match_started", {
                ...(careerId ? { career_id: careerId } : {}),
                mode: "quick",
                entry: "quick_match",
              });
            }}
            onPointerEnter={preloadQuickLive}
            onFocus={preloadQuickLive}
            disabled={!hydrated || catalogLoading || myClub === oppClub}
            aria-busy={!hydrated}
            className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 py-2 font-display text-base uppercase tracking-wide text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40 sm:ms-auto"
          >
            <Play size={17} aria-hidden="true" /> {t("quick.start")}
          </button>
          <Link
            to="/"
            className="py-2 text-center text-xs text-muted-foreground underline sm:text-left"
          >
            {t("quick.back")}
          </Link>
        </div>
      </div>
    </main>
  );
}

function TeamPicker({
  title,
  clubs,
  value,
  onChange,
  disabled,
}: {
  title: string;
  clubs: Club[];
  value: string;
  onChange: (id: string) => void;
  disabled: string;
}) {
  const { lang } = useT();
  const strengthMessages = quickMatchStrengthMessages(lang);
  const pickerId = useId();
  const selected = clubs.find((club) => club.id === value) ?? clubs[0]!;
  return (
    <section
      className="jm-side min-w-0 overflow-hidden rounded-2xl border border-border bg-card"
      style={{ "--kit": selected.primary } as CSSProperties}
    >
      <div aria-hidden="true" className="h-1" style={{ backgroundColor: selected.primary }} />
      <div className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-muted-foreground">
          <label htmlFor={pickerId}>{title}</label>
        </h2>
        <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <Crest club={selected} size={56} detail="full" />
          <span className="min-w-0 break-words font-display text-lg leading-tight">
            {selected.name}
          </span>
          <span
            className="rounded-md border border-border px-2 py-1 text-xs tabular-nums"
            aria-label={`${strengthMessages.accessibleLabel} ${selected.strength}`}
          >
            {strengthMessages.label} {selected.strength}
          </span>
        </div>
        <div className="jm-strength" aria-hidden="true">
          <i style={{ width: Math.min(100, Math.max(0, selected.strength)) + "%" }} />
        </div>
        <select
          id={pickerId}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          className="mt-3 min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ClubOptions clubs={clubs} disabled={disabled} />
        </select>
      </div>
    </section>
  );
}

// The labels do not change with interface language. Reuse the native option
// subtree while language detection or unrelated selection controls rerender.
const LeagueOptions = memo(function LeagueOptions({
  groups,
}: {
  groups: readonly QuickMatchLeagueGroup[];
}) {
  return groups.map(({ country, leagues }) => (
    <optgroup key={country} label={country}>
      {leagues.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {quickMatchLeagueOptionLabel(entry)}
        </option>
      ))}
    </optgroup>
  ));
});

const ClubOptions = memo(function ClubOptions({
  clubs,
  disabled,
}: {
  clubs: readonly Club[];
  disabled: string;
}) {
  return clubs.map((club) => (
    <option key={club.id} value={club.id} disabled={club.id === disabled}>
      {club.name}
    </option>
  ));
});
