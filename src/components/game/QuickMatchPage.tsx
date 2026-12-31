import { Link } from "@tanstack/react-router";
import { ArrowLeftRight } from "lucide-react";
import {
  type CSSProperties,
  memo,
  useDeferredValue,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import AccessibilitySettings from "@/components/accessibility/AccessibilitySettings";
import { Crest } from "@/components/game/Crest";
import { MatchLoading } from "@/components/game/MatchLoading";
import type { Club, League } from "@/game/types";
import { randomQuickMatchPair, selectableQuickMatchClubs } from "@/game/quick-match-selection";
import type { Difficulty } from "@/game/quickMatch";
import { loadQuickLive } from "@/game/quick-match-entry";
import {
  DEFAULT_QUICK_MATCH_LEAGUE,
  preloadQuickMatchCatalog,
  QUICK_MATCH_LEAGUE_DIRECTORY,
} from "@/game/quick-match-catalog";
import { RefereeWhistle } from "@/game/referee-whistle";
import { refereeWhistleMessages } from "@/i18n/referee-whistle";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-identifiers";
import { useT } from "@/i18n/provider";
import { quickMatchCoverMessages } from "@/i18n/quick-match-cover-messages";
import { quickMatchStrengthMessages } from "@/i18n/quick-match-strength";
import { existingCareerAnalyticsId } from "@/lib/career-analytics-id";
import { leagueOptionGroups } from "@/lib/league-options";

/*
 * This page has the tightest start-up budget of the site. The shared Button,
 * Field, NativeSelect and Progress bring the class merger along (9 KB gzip), so
 * the same looks and states are written in quick-cover.css instead.
 */

const preloadQuickLive = () => loadQuickLive().catch(() => undefined);
const preloadClubs = () => void preloadQuickMatchCatalog().catch(() => undefined);
const DIFFS = [
  ["facil", "quick.easy"],
  ["normal", "quick.normal"],
  ["dificil", "quick.hard"],
] as const satisfies readonly (readonly [Difficulty, string])[];
// Keep the native action disabled during SSR and until its event handlers exist.
const subscribeHydration = () => () => {};
const serverHydrated = () => false;
const clientHydrated = () => true;

export function QuickMatchPage() {
  const { t, lang } = useT();
  // The list is long, so another language reaches it after the rest of the page.
  const listLang = useDeferredValue(lang);
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const [leagueId, setLeagueId] = useState(DEFAULT_QUICK_MATCH_LEAGUE.id);
  const [league, setLeague] = useState<League>(DEFAULT_QUICK_MATCH_LEAGUE);
  const [myClub, setMyClub] = useState(DEFAULT_QUICK_MATCH_LEAGUE.clubs[0]!.id);
  const [oppClub, setOppClub] = useState(DEFAULT_QUICK_MATCH_LEAGUE.clubs[1]!.id);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [started, setStarted] = useState(false);
  // Not React.lazy: that one keeps a failed download for ever, and Play has to try again.
  const [QuickLive, setQuickLive] = useState<
    typeof import("@/components/game/QuickLive").default | null
  >(null);
  const [startError, setStartError] = useState(false);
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

  function openMatch() {
    setStartError(false);
    setStarted(true);
    if (QuickLive) return;
    loadQuickLive().then(
      (module) => setQuickLive(() => module.default),
      () => {
        whistle.current?.dispose();
        whistle.current = null;
        restoreStartFocus.current = true;
        setStartError(true);
        setStarted(false);
      },
    );
  }

  if (started) {
    return (
      <main>
        {QuickLive ? (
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
        ) : (
          <MatchLoading />
        )}
      </main>
    );
  }

  const text = quickMatchCoverMessages(lang);
  const home = league.clubs.find((club) => club.id === myClub);
  const away = league.clubs.find((club) => club.id === oppClub);

  return (
    <main className="jm-quick">
      <div className="jm-quick-top">
        <Link to="/" className="jm-quick-back">
          {t("quick.back")}
        </Link>
        <AccessibilitySettings />
      </div>
      <div className="jm-quick-title">
        <h1>{t("quick.title")}</h1>
        <p>{t("quick.description")}</p>
      </div>

      {/* The small directory stays SSR-visible; club data loads after interaction. */}
      <div className="jm-quick-league">
        <label htmlFor="quick-league">{t("nav.league")}</label>
        <span role="status">{catalogLoading ? t("common.loading") : ""}</span>
        {/* Never disabled while the clubs load: that would drop the keyboard focus. */}
        <select
          id="quick-league"
          value={leagueId}
          onChange={(event) => void chooseLeague(event.target.value)}
          onPointerEnter={preloadClubs}
          onFocus={preloadClubs}
          aria-busy={catalogLoading}
          aria-describedby={catalogError ? "quick-league-error" : undefined}
        >
          <LeagueOptions lang={listLang} />
        </select>
        {catalogError ? (
          <p id="quick-league-error" role="alert">
            {text.loadError}
          </p>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {home?.name} × {away?.name}
      </p>
      <div className="jm-duel">
        <TeamPicker
          title={t("quick.home")}
          clubs={league.clubs}
          value={myClub}
          onChange={setMyClub}
          other={oppClub}
          loading={catalogLoading}
        />
        <button
          type="button"
          className="jm-quick-button"
          aria-label={text.swap}
          title={text.swap}
          onClick={() => {
            setMyClub(oppClub);
            setOppClub(myClub);
          }}
        >
          <ArrowLeftRight size={20} aria-hidden="true" />
        </button>
        <TeamPicker
          title={t("quick.away")}
          clubs={league.clubs}
          value={oppClub}
          onChange={setOppClub}
          other={myClub}
          loading={catalogLoading}
        />
      </div>
      <p className="jm-quick-hint">{t("quick.hint")}</p>

      <div className="jm-quick-options">
        <fieldset>
          <legend>{text.difficulty}</legend>
          {DIFFS.map(([level, label]) => (
            <button
              key={level}
              type="button"
              className="jm-quick-button"
              onClick={() => setDifficulty(level)}
              aria-pressed={difficulty === level}
            >
              {t(label)}
            </button>
          ))}
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={whistleEnabled}
            onChange={(event) => setWhistleEnabled(event.target.checked)}
          />
          {refereeWhistleMessages(lang).label}
        </label>
      </div>

      <div className="jm-quick-actions">
        {startError ? <p role="alert">{text.startError}</p> : null}
        <button
          type="button"
          className="jm-quick-button"
          aria-busy={catalogLoading}
          aria-disabled={catalogLoading}
          onClick={() => {
            if (!catalogLoading) void randomize();
          }}
        >
          {t("quick.random")}
        </button>
        <button
          ref={startButton}
          type="button"
          className="jm-quick-button jm-quick-start"
          onClick={() => {
            whistle.current?.dispose();
            whistle.current = whistleEnabled ? RefereeWhistle.create() : null;
            openMatch();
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
        >
          {t("quick.start")}
        </button>
      </div>
    </main>
  );
}

function TeamPicker({
  title,
  clubs,
  value,
  onChange,
  other,
  loading,
}: {
  title: string;
  clubs: Club[];
  value: string;
  onChange: (id: string) => void;
  /** The club on the other side: a team cannot play itself. */
  other: string;
  loading: boolean;
}) {
  const { lang } = useT();
  const strengthMessages = quickMatchStrengthMessages(lang);
  const pickerId = useId();
  const selected = clubs.find((club) => club.id === value) ?? clubs[0]!;
  return (
    <section
      className="jm-side"
      style={
        {
          "--kit": selected.primary,
          "--value": Math.min(100, Math.max(0, selected.strength)) / 100,
        } as CSSProperties
      }
    >
      <h2>
        <label htmlFor={pickerId}>{title}</label>
      </h2>
      <div className="jm-side-club">
        <Crest club={selected} size={56} detail="full" />
        <select
          id={pickerId}
          value={value}
          disabled={loading}
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          <ClubOptions clubs={clubs} disabled={other} />
        </select>
      </div>
      <p aria-hidden="true">
        {strengthMessages.label} {selected.strength}
      </p>
      <div
        className="jm-strength"
        role="img"
        aria-label={`${strengthMessages.accessibleLabel} ${selected.strength}`}
      />
    </section>
  );
}

// Three hundred options: only another list language draws them again.
const LeagueOptions = memo(function LeagueOptions({ lang }: { lang: Lang }) {
  return leagueOptionGroups(QUICK_MATCH_LEAGUE_DIRECTORY, lang).map(({ label, leagues }) => (
    <optgroup key={label} label={label}>
      {leagues.map((entry) => (
        <option key={entry.id} value={entry.id}>
          {entry.label}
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
