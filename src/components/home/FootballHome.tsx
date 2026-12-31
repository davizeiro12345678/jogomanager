import { Await, getRouteApi, lazyRouteComponent, Link } from "@tanstack/react-router";
import { HomeLeaguePulse } from "@/components/home/HomeLeaguePulse";
import { Fragment, Suspense, lazy, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Menu, Play, X } from "lucide-react";
import { DiscordLink } from "@/components/DiscordLink";
import heroMobileAvif from "@/assets/hero-stadium.jpg?format=avif&w=390;450&aspect=1:2&fit=cover&position=centre&quality=44&as=srcset";
import heroAvif from "@/assets/hero-stadium.jpg?format=avif&w=640;1024;1080;1600&quality=52&as=srcset";
import heroWebp from "@/assets/hero-stadium.jpg?format=webp&w=640;1024;1080;1600&quality=62&as=srcset";
import heroFallback from "@/assets/hero-stadium.jpg?format=jpg&w=1024&quality=58&as=url";
import brandLogo from "@/assets/brand/jogomanager-logo-header.webp";
import { fillMessage } from "@/i18n/feature-messages";
import { expectPart } from "@/i18n/opening-page";
import { homeMessages, type HomeWords } from "@/i18n/pages/home";
import { usePageMessages } from "@/i18n/page-messages";
import { richText } from "@/i18n/rich-text";
import { hasStoredCareer, storedOwner } from "./stored-owner";
import brandLogoSources from "@/assets/brand/jogomanager-logo-header.webp?format=webp&w=224;320;420&quality=82&as=srcset";

// Defer lengthy editorial sections without creating an extra chunk for the tiny league pulse.
const HomeDetails = lazyRouteComponent(() => import("./HomeDetails"), "HomeDetails");
const SiteFooter = lazyRouteComponent(() => import("@/components/SiteFooter"), "SiteFooter");
// The server sends both; the browser takes the page over once it has them too.
expectPart(HomeDetails.preload!);
expectPart(SiteFooter.preload!);

/** The first mode is the page's proposal; the others are ways to try it. */
const MODE_PATHS = ["/new", "/partida-rapida", "/jogador", "/multiplayer"] as const;
const DECISION_PATHS = [
  "/guias",
  "/melhores-formacoes",
  "/planejamento-de-elenco",
  "/dicas-de-gestao",
] as const;
const TacticalPreview = lazy(() =>
  import("./TacticalPreview").then(({ TacticalPreview }) => ({ default: TacticalPreview })),
);

function DeferredTacticalPreview({ words }: { words: HomeWords["board"] }) {
  const anchor = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const node = anchor.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={anchor} className="home-tactics-slot">
      {near ? (
        <Suspense fallback={<div className="home-tactics-placeholder" aria-hidden="true" />}>
          <TacticalPreview words={words} />
        </Suspense>
      ) : (
        <div className="home-tactics-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}

/** Keep mobile navigation state out of the heavy, SSR-rendered Home body. */
function HomeNav({ hasCareer, signedIn }: { hasCareer: boolean; signedIn: boolean }) {
  const words = usePageMessages(homeMessages);
  const goesOn = hasCareer || signedIn;
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  return (
    <header className="home-nav">
      <Link to="/" className="home-brand" aria-label={words.brandLink}>
        <img
          src={brandLogo}
          srcSet={`${brandLogoSources}, ${brandLogo} 560w`}
          sizes="(max-width: 640px) 106px, 141px"
          alt={words.brandAlt}
          width={560}
          height={223}
          className="home-brand-logo"
          decoding="async"
        />
      </Link>
      <nav aria-label={words.mainNav} className="home-desktop-nav">
        <a href="#modos">{words.modesLink}</a>
        <Link to="/carreiras">{words.careers}</Link>
        <Link to="/guias">{words.guides}</Link>
        <DiscordLink>{words.community}</DiscordLink>
        {signedIn ? null : <Link to="/auth">{words.signIn}</Link>}
      </nav>
      <Link to={goesOn ? "/dashboard" : "/new"} className="home-button home-nav-cta">
        {goesOn ? words.navResume : words.navStart}
        <ArrowRight size={16} />
      </Link>
      <button
        ref={menuButton}
        className="home-menu-button"
        type="button"
        aria-label={menu ? words.closeMenu : words.openMenu}
        aria-expanded={menu}
        aria-controls="home-mobile-menu"
        onClick={() => setMenu(!menu)}
      >
        {menu ? <X /> : <Menu />}
      </button>
      {menu ? (
        <nav
          id="home-mobile-menu"
          className="home-mobile-menu"
          aria-label={words.mobileNav}
          onClickCapture={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setMenu(false);
          }}
        >
          <a href="#modos" onClick={() => setMenu(false)}>
            {words.modesLink}
          </a>
          <Link to="/carreiras" onClick={() => setMenu(false)}>
            {words.careers}
          </Link>
          <Link to="/guias" onClick={() => setMenu(false)}>
            {words.coachGuides}
          </Link>
          <DiscordLink>{words.community}</DiscordLink>
          {signedIn ? null : (
            <Link to="/auth" onClick={() => setMenu(false)}>
              {words.signInAccount}
            </Link>
          )}
        </nav>
      ) : null}
    </header>
  );
}

/** Opening a decision must not reconcile the hero, navigation or editorial sections. */
function HomeSystems() {
  const words = usePageMessages(homeMessages);
  const [system, setSystem] = useState(0);
  return (
    <section className="home-manager-section home-section" aria-labelledby="home-manager-title">
      <div className="home-manager-copy">
        <h2 id="home-manager-title">{richText(words.decisionsTitle)}</h2>
        <ul className="home-decisions">
          {words.decisions.map((item, i) => (
            <li key={item.title}>
              <h3>
                <button
                  type="button"
                  aria-expanded={system === i}
                  aria-controls={`home-decision-${i}`}
                  onClick={() => setSystem(i)}
                >
                  {item.title}
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </h3>
              <div id={`home-decision-${i}`} hidden={system !== i}>
                <p>{item.text}</p>
                <Link to={DECISION_PATHS[i]!} className="home-link">
                  {item.cta}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <DeferredTacticalPreview words={words.board} />
    </section>
  );
}

export function FootballHome() {
  const { leagues } = getRouteApi("/").useLoaderData();
  const words = usePageMessages(homeMessages);
  const [resume, setResume] = useState<{
    club: string;
    season: number;
    round: number;
    /** Next league opponent, when the saved calendar still has a match this round. */
    next: { opponent: string; home: boolean } | null;
  } | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  // An account whose career is not on this device yet finds it, or starts one, inside.
  const goesOn = Boolean(resume) || signedIn;
  useEffect(() => {
    let active = true;
    let owner: string | null = null;
    // First-time visitors do not have a guest career. Avoid importing the
    // 30 KB+ offline persistence module and idb helpers during home hydration
    // when readLocalCareer() could only return null. The blocked-storage case
    // still falls back to the original validated reader.
    try {
      owner = storedOwner(window.localStorage);
      if (owner) setSignedIn(true);
      if (!hasStoredCareer(window.localStorage, owner)) return;
    } catch {
      // Storage may be blocked or unavailable in private browsing.
    }
    // Returning players alone need the catalogue to resolve their club name.
    void import("@/lib/careerStorage")
      .then(async ({ readLocalCareer }) => {
        const save = readLocalCareer(owner);
        if (!save || !active) return;
        const [{ CLUBS }, { readMyClub }, { readCustom }] = await Promise.all([
          import("@/game/data/leagues"),
          import("@/lib/my-club-storage"),
          import("@/lib/custom-data-storage"),
        ]);
        if (active) {
          const created = readMyClub();
          const custom = readCustom().clubs;
          const nameOf = (id: string) =>
            (created?.id === id ? created.name : undefined) ??
            custom[id]?.name ??
            CLUBS[id]?.name ??
            id;
          // A sacked manager has no match to play until he takes another club.
          const fixture = save.sacked
            ? undefined
            : (save.fixtures ?? []).find(
                (f) => f.round === save.round && (f.home === save.clubId || f.away === save.clubId),
              );
          setResume({
            club: nameOf(save.clubId),
            season: save.season ?? 1,
            round: save.round ?? 1,
            next: fixture
              ? {
                  opponent: nameOf(fixture.home === save.clubId ? fixture.away : fixture.home),
                  home: fixture.home === save.clubId,
                }
              : null,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return (
    <div className="football-home">
      <HomeNav hasCareer={Boolean(resume)} signedIn={signedIn} />
      <main>
        <section id="home-content" className="home-hero" aria-labelledby="home-title" tabIndex={-1}>
          <picture>
            <source
              media="(max-width: 640px)"
              type="image/avif"
              srcSet={heroMobileAvif}
              sizes="100vw"
            />
            <source type="image/avif" srcSet={heroAvif} sizes="100vw" />
            <source type="image/webp" srcSet={heroWebp} sizes="100vw" />
            <img
              className="home-hero-image"
              src={heroFallback}
              alt=""
              width={1600}
              height={912}
              fetchPriority="high"
              // AVIF decode should not synchronously monopolize the mobile main thread.
              decoding="async"
            />
          </picture>
          <div className="home-hero-shade" aria-hidden="true" />
          <div className="home-hero-content">
            <h1 id="home-title">
              <span className="sr-only">{words.about}</span>
              {words.heroTop}
              <br />
              <em>{words.heroBottom}</em>
            </h1>
            <p className="home-hero-copy">{words.heroText}</p>
            <div className="home-hero-actions">
              <Link to={goesOn ? "/dashboard" : "/new"} className="home-button">
                {goesOn ? words.heroResume : words.heroStart}
                <ArrowRight size={19} />
              </Link>
              <Link to="/partida-rapida" className="home-button home-button-secondary">
                <Play size={16} />
                {words.tryMatch}
              </Link>
            </div>
            <p className="home-hero-note">
              {words.notes.map((note, at) => (
                <Fragment key={note}>
                  {at ? " " : null}
                  <span>{note}</span>
                </Fragment>
              ))}
            </p>
            <dl className="home-hero-stats" aria-label={words.numbers}>
              {words.stats.map((stat) => (
                <div key={stat.name}>
                  <dt>{stat.name}</dt>
                  <dd>
                    <bdi>{stat.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
            {resume ? (
              <div className="home-resume-wrap">
                <Link to="/dashboard" className="home-resume">
                  <strong>{resume.club}</strong>
                  <small>
                    {fillMessage(
                      resume.next
                        ? resume.next.home
                          ? words.resumeHome
                          : words.resumeAway
                        : words.resume,
                      {
                        season: resume.season,
                        round: resume.round,
                        opponent: resume.next?.opponent ?? "",
                      },
                    )}
                  </small>
                  <ChevronRight size={20} />
                </Link>
                {resume.next ? (
                  <Link to="/pre-jogo" className="home-resume-play">
                    {words.nextMatch}
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
        <div className="home-body">
          <section id="modos" className="home-section" aria-labelledby="home-modes-title">
            <h2 id="home-modes-title">{words.modesTitle}</h2>
            <ul className="home-mode-grid">
              {words.modes.map((mode, i) => (
                <li key={mode.title}>
                  <Link to={MODE_PATHS[i]!} className="home-mode">
                    <h3>{mode.title}</h3>
                    <p>{mode.text}</p>
                    <span className="home-mode-link">
                      {mode.cta}
                      <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <HomeSystems />
          <section className="home-first-season" aria-labelledby="home-first-title">
            <h2 id="home-first-title">{words.stepsTitle}</h2>
            <ol>
              {words.steps.map(({ title, text }, i) => (
                <li key={title}>
                  <span aria-hidden="true">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <Link to="/new" className="home-button">
              {words.stepsStart}
              <ArrowRight size={18} />
            </Link>
          </section>
          <Suspense fallback={null}>
            <Await promise={leagues}>
              {(resolved) => <HomeLeaguePulse leagues={resolved} words={words.leagues} />}
            </Await>
          </Suspense>
          <div className="home-guide-content">
            <Suspense fallback={null}>
              <HomeDetails />
            </Suspense>
          </div>
          <nav className="home-more-modes" aria-label={words.otherNav}>
            <span>{words.yourWay}</span>
            <Link to="/clube/novo">
              {words.ownClub} <ArrowRight size={15} />
            </Link>
            <Link to="/jogar-offline">
              {words.offline} <ArrowRight size={15} />
            </Link>
            <Link to="/visual">
              {words.graphics} <ArrowRight size={15} />
            </Link>
            <Link to="/modo-carreira-de-jogador">
              {words.playerGuide} <ArrowRight size={15} />
            </Link>
          </nav>
          <section className="home-final-cta">
            <div>
              <h2>{richText(words.finalTitle)}</h2>
            </div>
            <div>
              <Link to={goesOn ? "/dashboard" : "/new"} className="home-button">
                {goesOn ? words.finalResume : words.finalStart}
                <ArrowRight size={19} />
              </Link>
              {signedIn ? null : (
                <p>{richText(words.finalNote, { a: (text) => <Link to="/auth">{text}</Link> })}</p>
              )}
            </div>
          </section>
        </div>
      </main>
      <div className="home-body">
        <Suspense fallback={null}>
          <SiteFooter path="/" />
        </Suspense>
      </div>
    </div>
  );
}
