import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, Lock, Search, Star } from "lucide-react";
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState } from "react";

import { useCinematicPreload } from "@/components/game/cinematic/cinematic-loading";
import { Chips, LeagueOptions } from "@/components/game/creation-parts";
import { RangeField } from "@/components/game/RangeField";
import { CreationSteps, StepHeading } from "@/components/game/CreationSteps";
import { Crest } from "@/components/game/Crest";
import { Flag } from "@/components/game/Flag";
import { ManagerPortrait } from "@/components/game/ManagerPortrait";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorPanel, SkeletonRows } from "@/components/ui/content-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { careerCountries } from "@/game/career-countries";
import { discoverClubs, type CareerChallenge, type ClubDiscovery } from "@/game/club-discovery";
import { getLeague } from "@/game/data/leagues";
import { HAIR_COLORS } from "@/game/manager-look-options";
import {
  createManagerProfile,
  DEFAULT_MANAGER_ATTRIBUTES,
  DEFAULT_MANAGER_LOOK,
} from "@/game/manager-profile";
import type { ManagerAttributes, ManagerLook, ManagerPersonality } from "@/game/types";
import { bandMessages } from "@/features/sandbox/band-messages";
import { preloadCareerOpening, useCareerStart } from "@/hooks/useCareerStart";
import { useMoreLeagues } from "@/hooks/useMoreLeagues";
import { useT } from "@/i18n/context";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { managerCreationMessages } from "@/i18n/manager-creation-messages";
import { leagueCountry, leagueLabel } from "@/lib/league-options";
import { pointsLeft } from "@/lib/manager-points";
import { containsProfanity } from "@/lib/moderation";
import { newCareerLeagues } from "@/lib/new-career-catalog";

import "@/components/game/career-create.css";

const Cutscene = lazy(() =>
  import("@/components/game/Cutscene").then((m) => ({ default: m.Cutscene })),
);

// The second and third steps. They arrive right after the first one is on screen.
const loadManagerFields = () => import("@/components/game/ManagerFields");
const ManagerLookFields = lazy(() =>
  loadManagerFields().then((m) => ({ default: m.ManagerLookFields })),
);
const ManagerProfileFields = lazy(() =>
  loadManagerFields().then((m) => ({ default: m.ManagerProfileFields })),
);

const PAGE = 24;
const CHALLENGES = [
  ["all", "challengeAll"],
  ["contender", "challengeTitles"],
  ["build", "challengeBuild"],
  ["underdog", "challengeUnderdog"],
] as const satisfies readonly [CareerChallenge, string][];

/** A slow optional sports endpoint cannot trap a guest in the wizard. */
async function warmUpSquad(clubId: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      import("@/lib/realSquads").then(({ loadRealSquad }) => loadRealSquad(clubId)),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 8000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const FreePlayBand = lazy(() => import("@/features/sandbox/FreePlayBand"));

export function NewCareer() {
  const freePlay = useSandboxSlot();
  const navigate = useNavigate();
  const { lang } = useT();
  const text = managerCreationMessages(lang);
  const opening = useCareerStart();
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [name, setName] = useState("");
  const nameBlocked = containsProfanity(name);
  const [age, setAge] = useState(38);
  const more = useMoreLeagues();
  const [catalog, setCatalog] = useState(newCareerLeagues);
  useEffect(() => {
    if (more.state === "ready") setCatalog(newCareerLeagues());
  }, [more.state]);
  const [country, setCountry] = useState(catalog[0]!.id);
  const [look, setLook] = useState<ManagerLook>({
    ...DEFAULT_MANAGER_LOOK,
    hairColor: HAIR_COLORS[0]!,
  });
  const [personality, setPersonality] = useState<ManagerPersonality>("motivador");
  const [reputation, setReputation] = useState(3);
  const [attrs, setAttrs] = useState<ManagerAttributes>({ ...DEFAULT_MANAGER_ATTRIBUTES });
  const [leagueId, setLeagueId] = useState(catalog[0]!.id);
  const [clubQuery, setClubQuery] = useState("");
  const query = useDeferredValue(clubQuery);
  const [challenge, setChallenge] = useState<CareerChallenge>("all");
  const [available, setAvailable] = useState(false);
  const [scopeSearch, setScopeSearch] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [selected, setSelected] = useState<ClubDiscovery | null>(null);
  const [scene, setScene] = useState(false);
  const loading = opening.starting;
  const hydrating = opening.status === "loading";
  const locked = loading || hydrating;
  useCinematicPreload(loading || scene);
  useEffect(() => {
    void loadManagerFields().catch(() => undefined);
  }, []);
  useEffect(() => {
    if (step !== 3) return;
    preloadCareerOpening();
    let active = true;
    let unsubscribe: (() => void) | undefined;
    // The catalog hydrates the shared league list in place. Give React a new
    // snapshot so memoized discovery depends on the data it actually reads.
    const bump = () => {
      if (active) setCatalog(newCareerLeagues());
    };
    void import("@/lib/db-catalog")
      .then(({ CATALOG_EVENT, loadDbCatalog }) => {
        if (!active) return;
        window.addEventListener(CATALOG_EVENT, bump);
        unsubscribe = () => window.removeEventListener(CATALOG_EVENT, bump);
        void loadDbCatalog().then(bump);
      })
      .catch(() => undefined); // Bundled clubs remain available offline.
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [step]);
  useEffect(() => {
    setLimit(PAGE);
  }, [query, leagueId, challenge, available, scopeSearch]);
  const left = pointsLeft(attrs);
  const countries = useMemo(
    () =>
      careerCountries(catalog)
        .map((option) => ({ id: option.id, name: leagueCountry(option, lang) }))
        .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [catalog, lang],
  );
  const countryLabel = leagueCountry(getLeague(country), lang);
  const clubs = useMemo(
    () =>
      step !== 3
        ? []
        : discoverClubs(catalog, {
            query,
            leagueId,
            reputation,
            challenge,
            availableOnly: available,
            scopeSearch,
            countryName: (league) => leagueCountry(league, lang),
          }),
    [step, query, leagueId, reputation, challenge, available, scopeSearch, catalog, lang],
  );
  const everywhere = query.trim() !== "" && !scopeSearch;
  const selectionLocked = !!selected && selected.reputation > reputation;
  const managerName = name.trim() || text.fallbackName;

  function go(next: number) {
    setFurthest((prev) => Math.max(prev, next));
    setStep(next);
  }
  async function start() {
    if (!selected || selectionLocked) return;
    // The step bar can come back here past a name that was changed on the way.
    if (nameBlocked) return setStep(0);
    const { club, league } = selected;
    // The arrival scene greets the manager by name.
    setName(managerName);
    const profile = createManagerProfile({
      name: managerName,
      country,
      age,
      favClub: club.id,
      look,
      personality,
      reputation,
      attrs,
    });
    const started = await opening.start(
      ({ initCareer, startWorldForNewCareer }) => {
        startWorldForNewCareer(club.id);
        return initCareer(league.id, club.id, profile.name, profile);
      },
      () => warmUpSquad(club.id),
    );
    if (started) setScene(true);
  }

  const headings = [
    [text.identityTitle, text.identityHint],
    [text.lookTitle, text.lookHint],
    [text.profileTitle, text.profileHint],
    [text.clubTitle, text.clubHint],
  ] as const;
  const [title, hint] = headings[step]!;
  const failure =
    opening.failure === "replace"
      ? text.failedReplace
      : opening.failure === "create"
        ? text.failedCreate
        : opening.failure === "prepare"
          ? text.failedPrepare
          : null;
  const saveProblem = opening.offline
    ? text.offline
    : opening.status === "error"
      ? text.unconfirmed
      : null;

  return (
    <main className="career-create" lang={featureMessageLanguage(lang)} dir="ltr">
      {freePlay ? (
        <Suspense fallback={null}>
          <FreePlayBand />
        </Suspense>
      ) : null}
      <header className="career-top">
        <Link to="/" className="creation-link">
          <ArrowLeft size={16} aria-hidden="true" />
          {text.home}
        </Link>
        <span>
          PRO FOOTBALL MANAGER <b>3D</b>
        </span>
        {opening.signedIn ? null : (
          <Link to="/auth" className="creation-link">
            {text.signIn}
          </Link>
        )}
      </header>
      <div className="creation">
        <div className="creation-head">
          <h1>{text.title}</h1>
          <p>
            {text.intro}{" "}
            <span className="career-create-save-note">
              {opening.signedIn ? text.account : text.guest}
            </span>
          </p>
          <p className="career-other-starts">
            {text.otherStarts}
            <Link to="/jogador" className="creation-link">
              {text.asPlayer}
            </Link>
            <Link to="/clube/novo" className="creation-link">
              {text.ownClub}
            </Link>
            <Link to="/sandbox" className="creation-link">
              {bandMessages(lang).badge}
            </Link>
          </p>
        </div>
        <CreationSteps
          className="career-steps"
          labels={[text.stepIdentity, text.stepLook, text.stepProfile, text.stepClub]}
          current={step}
          furthest={furthest}
          disabled={locked}
          onSelect={go}
        />
        <div className="creation-layout">
          <section className="creation-editor" aria-busy={locked}>
            <StepHeading
              className="career-step-heading"
              step={step}
              total={4}
              title={title}
              hint={hint}
            />
            <fieldset disabled={locked} className="creation-fields">
              {hydrating ? (
                <p role="status" className="creation-note">
                  {text.loadingSave}
                </p>
              ) : null}
              {saveProblem ? (
                <p role="alert" className="creation-problem career-error">
                  {saveProblem}{" "}
                  <Button variant="link" onClick={() => void opening.retry()}>
                    {text.retry}
                  </Button>
                </p>
              ) : null}
              {step === 0 && (
                <>
                  <Field label={text.name} error={nameBlocked ? text.nameBlocked : undefined}>
                    <Input
                      className="career-input"
                      value={name}
                      maxLength={48}
                      autoComplete="nickname"
                      placeholder={text.namePlaceholder}
                      onChange={(event) => setName(event.target.value)}
                    />
                  </Field>
                  <RangeField
                    label={text.age}
                    text={fillMessage(text.years, { n: age })}
                    min={20}
                    max={75}
                    value={age}
                    onChange={setAge}
                  />
                  <Field label={text.country}>
                    <NativeSelect
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                    >
                      {countries.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </>
              )}
              <Suspense fallback={null}>
                {step === 1 && <ManagerLookFields text={text} look={look} onChange={setLook} />}
                {step === 2 && (
                  <ManagerProfileFields
                    text={text}
                    personality={personality}
                    onPersonality={setPersonality}
                    reputation={reputation}
                    onReputation={setReputation}
                    attrs={attrs}
                    onAttrs={setAttrs}
                  />
                )}
              </Suspense>
              {step !== 3 || more.state === "ready" ? null : more.state === "failed" ? (
                <ErrorPanel retryLabel={text.retry} onRetry={more.retry} />
              ) : (
                <SkeletonRows />
              )}
              {step === 3 && more.state === "ready" && (
                <>
                  <div className="creation-pair">
                    <Field label={text.search}>
                      <div className="career-search">
                        <Search size={18} aria-hidden="true" />
                        <Input
                          type="search"
                          value={clubQuery}
                          placeholder={text.searchPlaceholder}
                          onChange={(event) => {
                            setClubQuery(event.target.value);
                            setScopeSearch(false);
                          }}
                        />
                      </div>
                    </Field>
                    <Field label={text.league}>
                      <NativeSelect
                        value={leagueId}
                        onChange={(event) => {
                          setLeagueId(event.target.value);
                          setScopeSearch(true);
                        }}
                      >
                        <LeagueOptions leagues={catalog} />
                      </NativeSelect>
                    </Field>
                  </div>
                  <Chips
                    label={text.challenge}
                    value={challenge}
                    options={CHALLENGES.map(([id, label]) => ({ id, label: text[label] }))}
                    onChange={setChallenge}
                  />
                  <label className="creation-check">
                    <input
                      type="checkbox"
                      checked={available}
                      onChange={(event) => setAvailable(event.target.checked)}
                    />
                    {text.onlyAvailable}
                  </label>
                  <div>
                    <p role="status" className="creation-note">
                      {clubs.length === 1
                        ? text.foundOne
                        : fillMessage(text.foundMany, { n: clubs.length })}
                    </p>
                    {query ? (
                      <p className="creation-note">
                        {scopeSearch
                          ? fillMessage(text.searchingIn, {
                              league: leagueLabel(getLeague(leagueId), lang),
                            })
                          : text.searchingAll}
                        {scopeSearch ? (
                          <Button variant="link" onClick={() => setScopeSearch(false)}>
                            {text.searchWorld}
                          </Button>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  {clubs.length ? (
                    <div className="career-club-grid">
                      {clubs.slice(0, limit).map((row) => (
                        <button
                          key={row.club.id}
                          type="button"
                          className="career-club"
                          aria-pressed={selected?.club.id === row.club.id}
                          disabled={row.locked}
                          onClick={() => {
                            setSelected(row);
                            opening.clearFailure();
                          }}
                        >
                          <Crest club={row.club} size={40} detail="simple" />
                          <span>
                            <strong>{row.club.name}</strong>
                            {everywhere ? <small>{leagueLabel(row.league, lang)}</small> : null}
                            {row.locked ? (
                              <small>
                                <Lock size={12} aria-hidden="true" className="me-1 inline" />
                                {fillMessage(text.locked, { n: row.reputation })}
                              </small>
                            ) : null}
                          </span>
                          {selected?.club.id === row.club.id ? (
                            <Check size={18} aria-hidden="true" />
                          ) : (
                            <span className="career-club-strength">
                              <span aria-hidden="true">{row.club.strength}</span>
                              <span className="sr-only">
                                {fillMessage(text.strength, { n: row.club.strength })}
                              </span>
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<Search size={32} strokeWidth={1.5} />}
                      title={text.noClubs}
                      hint={text.noClubsHint}
                      action={
                        <Button
                          variant="outline"
                          onClick={() => {
                            setClubQuery("");
                            setChallenge("all");
                            setAvailable(false);
                            setScopeSearch(false);
                          }}
                        >
                          {text.clearFilters}
                        </Button>
                      }
                    />
                  )}
                  {clubs.length > limit ? (
                    <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
                      {fillMessage(text.showMore, { n: clubs.length - limit })}
                    </Button>
                  ) : null}
                </>
              )}
            </fieldset>
            <div className="creation-actions">
              {step === 3 && opening.hasCareer && selected ? (
                <label className="creation-check">
                  <input
                    type="checkbox"
                    checked={opening.replace}
                    disabled={locked}
                    onChange={(event) => opening.setReplace(event.target.checked)}
                  />
                  {text.replace}
                </label>
              ) : null}
              {step === 3 && (selectionLocked || failure) ? (
                <p role="alert" className="creation-problem career-error">
                  {selectionLocked
                    ? fillMessage(text.needsStars, { n: selected!.reputation })
                    : failure}
                </p>
              ) : null}
              <Button variant="ghost" onClick={() => go(step - 1)} disabled={step === 0 || locked}>
                <ArrowLeft aria-hidden="true" />
                {text.back}
              </Button>
              {step < 3 ? (
                <Button
                  size="lg"
                  className="creation-next"
                  disabled={nameBlocked || (step === 2 && left !== 0) || locked}
                  onClick={() => go(step + 1)}
                >
                  {step === 2
                    ? left === 0
                      ? text.nextClub
                      : left === 1
                        ? text.spendOne
                        : fillMessage(text.spendMany, { n: left })
                    : text.next}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <>
                  <div className="career-selection" role="status">
                    {selected ? (
                      <>
                        <Crest club={selected.club} size={40} />
                        <div>
                          <h3>{selected.club.name}</h3>
                          <p>{leagueLabel(selected.league, lang)}</p>
                        </div>
                      </>
                    ) : (
                      <p>{text.chooseFirst}</p>
                    )}
                  </div>
                  {selected ? (
                    <Button
                      size="lg"
                      className="creation-next"
                      disabled={!loading && (!opening.allowed || selectionLocked)}
                      loading={loading}
                      onClick={() => void start()}
                    >
                      {loading
                        ? text.preparing
                        : fillMessage(text.takeOver, { club: selected.club.short })}
                    </Button>
                  ) : null}
                </>
              )}
            </div>
          </section>
          <aside className="creation-file career-identity" aria-label={text.file}>
            <div className="career-portrait">
              <ManagerPortrait look={look} size={132} />
            </div>
            <div className="career-identity-copy">
              <h2>{managerName}</h2>
              <p>
                <Flag league={country} country={getLeague(country).country} size={14} />{" "}
                {countryLabel} · {fillMessage(text.years, { n: age })}
              </p>
              <p>{text[personality]}</p>
              <div
                className="career-stars"
                role="img"
                aria-label={fillMessage(text.stars, { n: reputation })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} size={18} fill={n <= reputation ? "currentColor" : "none"} />
                ))}
              </div>
              <p>
                {reputation <= 2 ? text.noteLow : reputation === 3 ? text.noteMid : text.noteHigh}
              </p>
            </div>
          </aside>
        </div>
      </div>
      {scene ? (
        <Suspense
          fallback={
            <div className="career-arrival-loading" role="status">
              <p>{text.arriving}</p>
              <Button variant="outline" onClick={() => void navigate({ to: "/club" })}>
                {text.goToClub}
              </Button>
            </div>
          }
        >
          <Cutscene
            scene="arrival"
            look={look}
            club={selected?.club}
            managerName={name.trim()}
            onDone={() => {
              setScene(false);
              void navigate({ to: "/club" });
            }}
          />
        </Suspense>
      ) : null}
    </main>
  );
}
