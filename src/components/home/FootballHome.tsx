import { Await, getRouteApi, Link } from "@tanstack/react-router";
import { HomeLeaguePulse } from "@/components/home/HomeLeaguePulse";
import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronRight, Menu, Play, X } from "lucide-react";
import { SiteFooter } from "@/components/SiteFooter";
import { DiscordLink } from "@/components/DiscordLink";
import heroMobileAvif from "@/assets/hero-stadium.jpg?format=avif&w=390;450&aspect=1:2&fit=cover&position=centre&quality=44&as=srcset";
import heroAvif from "@/assets/hero-stadium.jpg?format=avif&w=640;1024;1080;1600&quality=52&as=srcset";
import heroWebp from "@/assets/hero-stadium.jpg?format=webp&w=640;1024;1080;1600&quality=62&as=srcset";
import heroFallback from "@/assets/hero-stadium.jpg?format=jpg&w=1024&quality=58&as=url";
import brandLogo from "@/assets/brand/jogomanager-logo-header.webp";
import brandLogoSources from "@/assets/brand/jogomanager-logo-header.webp?format=webp&w=224;320;420&quality=82&as=srcset";

// Defer lengthy editorial sections without creating an extra chunk for the tiny league pulse.
const HomeDetails = lazy(() => import("./HomeDetails").then((m) => ({ default: m.HomeDetails })));
/** The first mode is the page's proposal; the others are ways to try it. */
const MODES = [
  {
    title: "Carreira de técnico",
    text: "Crie seu treinador, escolha um clube e conduza a temporada inteira: escalação, treinos, contratações, metas da diretoria e orçamento. O resultado de uma rodada muda o elenco que você terá na seguinte.",
    to: "/new",
    cta: "Assumir um clube",
  },
  {
    title: "Partida rápida em 3D",
    text: "Escolha dois clubes e assista ao confronto no estádio 3D, com narração, câmeras de transmissão e estatísticas ao vivo.",
    to: "/partida-rapida",
    cta: "Jogar uma partida",
  },
  {
    title: "Carreira de jogador",
    text: "Comece como um atleta jovem, defina posição e estilo e evolua com minutos em campo, treinos e propostas de outros clubes.",
    to: "/jogador",
    cta: "Criar meu atleta",
  },
  {
    title: "Desafio 1x1 com amigos",
    text: "Crie uma sala, envie o código para um amigo e disputem a mesma partida. O resultado é calculado pelo servidor.",
    to: "/multiplayer",
    cta: "Abrir multiplayer",
  },
] as const;
const DECISIONS = [
  {
    title: "Prepare o elenco",
    text: "Confira condição física, suspensões e banco antes de escalar. Distribua os minutos para chegar inteiro à próxima rodada.",
    to: "/guias",
    cta: "Preparar minha primeira temporada",
  },
  {
    title: "Dê uma identidade ao time",
    text: "Escolha formação, mentalidade e pressão. Observe o adversário e ajuste o plano durante a partida.",
    to: "/melhores-formacoes",
    cta: "Entender as táticas",
  },
  {
    title: "Contrate com um plano",
    text: "Leia os relatórios dos olheiros e compare posição, potencial, taxa, luvas e salário semanal antes de negociar.",
    to: "/planejamento-de-elenco",
    cta: "Planejar scouting e contratações",
  },
  {
    title: "Construa uma carreira",
    text: "Acompanhe orçamento, metas da diretoria e resultados da temporada. Exporte uma cópia da carreira antes de grandes alterações.",
    to: "/dicas-de-gestao",
    cta: "Organizar as finanças",
  },
] as const;
const STEPS = [
  [
    "Escolha o desafio",
    "Assuma um favorito ao título ou um clube pequeno que precisa subir de divisão.",
  ],
  [
    "Monte o elenco",
    "Compare condição física, posição e potencial; use olheiros antes de gastar o orçamento.",
  ],
  [
    "Defina a tática",
    "Formação, mentalidade, pressão e substituições. Mude uma coisa por vez e observe o efeito.",
  ],
  [
    "Assista e ajuste",
    "A partida roda em 3D. No intervalo, corrija o plano a partir do que aconteceu em campo.",
  ],
] as const;
const TITLES = {
  modes: "Quatro jeitos de jogar futebol como técnico",
  steps: "Sua primeira temporada em quatro passos",
  playerGuide: "Como funciona a carreira de jogador",
} as const;
const TacticalPreview = lazy(() =>
  import("./TacticalPreview").then(({ TacticalPreview }) => ({ default: TacticalPreview })),
);

function DeferredTacticalPreview() {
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
          <TacticalPreview />
        </Suspense>
      ) : (
        <div className="home-tactics-placeholder" aria-hidden="true" />
      )}
    </div>
  );
}

/** Keep mobile navigation state out of the heavy, SSR-rendered Home body. */
function HomeNav({ hasCareer }: { hasCareer: boolean }) {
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
      <Link to="/" className="home-brand" aria-label="jogomanager — início">
        <img
          src={brandLogo}
          srcSet={`${brandLogoSources}, ${brandLogo} 560w`}
          sizes="(max-width: 640px) 106px, 141px"
          alt="jogomanager — Da várzea à final, cada decisão é sua"
          width={560}
          height={223}
          className="home-brand-logo"
          decoding="async"
        />
      </Link>
      <nav aria-label="Navegação principal" className="home-desktop-nav">
        <a href="#modos">Modos de jogo</a>
        <Link to="/carreiras">Minhas carreiras</Link>
        <Link to="/guias">Guias</Link>
        <DiscordLink>Comunidade</DiscordLink>
        <Link to="/auth">Entrar</Link>
      </nav>
      <Link to={hasCareer ? "/dashboard" : "/new"} className="home-button home-nav-cta">
        {hasCareer ? "Continuar carreira" : "Começar a jogar"}
        <ArrowRight size={16} />
      </Link>
      <button
        ref={menuButton}
        className="home-menu-button"
        type="button"
        aria-label={menu ? "Fechar menu" : "Abrir menu"}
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
          aria-label="Navegação no celular"
          onClickCapture={(event) => {
            if (event.target instanceof Element && event.target.closest("a")) setMenu(false);
          }}
        >
          <a href="#modos" onClick={() => setMenu(false)}>
            Modos de jogo
          </a>
          <Link to="/carreiras" onClick={() => setMenu(false)}>
            Minhas carreiras
          </Link>
          <Link to="/guias" onClick={() => setMenu(false)}>
            Guias do treinador
          </Link>
          <DiscordLink>Comunidade</DiscordLink>
          <Link to="/auth" onClick={() => setMenu(false)}>
            Entrar na conta
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

/** Opening a decision must not reconcile the hero, navigation or editorial sections. */
function HomeSystems() {
  const [system, setSystem] = useState(0);
  return (
    <section className="home-manager-section home-section" aria-labelledby="home-manager-title">
      <div className="home-manager-copy">
        <h2 id="home-manager-title">
          O futebol começa
          <br />
          antes da bola rolar.
        </h2>
        <ul className="home-decisions">
          {DECISIONS.map((item, i) => (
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
                <Link to={item.to} className="home-link">
                  {item.cta}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <DeferredTacticalPreview />
    </section>
  );
}

export function FootballHome() {
  const { leagues } = getRouteApi("/").useLoaderData();
  const [resume, setResume] = useState<{
    club: string;
    season: number;
    round: number;
    /** Next league opponent, when the saved calendar still has a match this round. */
    next: { opponent: string; home: boolean } | null;
  } | null>(null);
  useEffect(() => {
    let active = true;
    // First-time visitors do not have a guest career. Avoid importing the
    // 30 KB+ offline persistence module and idb helpers during home hydration
    // when readLocalCareer() could only return null. The blocked-storage case
    // still falls back to the original validated reader.
    try {
      if (
        window.localStorage.getItem("manager3d.career.v2.guest") === null &&
        window.localStorage.getItem("manager3d.career.v1") === null
      )
        return;
    } catch {
      // Storage may be blocked or unavailable in private browsing.
    }
    // Returning players alone need the catalogue to resolve their club name.
    void import("@/lib/careerStorage")
      .then(async ({ readLocalCareer }) => {
        const save = readLocalCareer();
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
      <HomeNav hasCareer={Boolean(resume)} />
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
              <span className="sr-only">Pro Football Manager 3D: jogo de gestão de futebol. </span>
              SEU CLUBE.
              <br />
              <em>SUA HISTÓRIA.</em>
            </h1>
            <p className="home-hero-copy">
              Do primeiro treino ao último apito, você está no comando. Monte o time, viva a
              temporada e veja suas decisões ganharem vida em 3D.
            </p>
            <div className="home-hero-actions">
              <Link to={resume ? "/dashboard" : "/new"} className="home-button">
                {resume ? "Continuar minha carreira" : "Criar minha carreira"}
                <ArrowRight size={19} />
              </Link>
              <Link to="/partida-rapida" className="home-button home-button-secondary">
                <Play size={16} />
                Experimentar uma partida
              </Link>
            </div>
            <p className="home-hero-note">
              <span>Grátis para começar</span> <span>Direto no navegador</span>{" "}
              <span>Sem cadastro inicial</span>
            </p>
            <dl className="home-hero-stats" aria-label="O jogo em números">
              <div>
                <dt>Clubes</dt>
                <dd>24 mil+</dd>
              </div>
              <div>
                <dt>Jogadores reais</dt>
                <dd>200 mil</dd>
              </div>
              <div>
                <dt>Ligas</dt>
                <dd>1.900</dd>
              </div>
            </dl>
            {resume ? (
              <div className="home-resume-wrap">
                <Link to="/dashboard" className="home-resume">
                  <strong>{resume.club}</strong>
                  <small>
                    Temporada {resume.season} · rodada {resume.round}
                    {resume.next
                      ? ` · ${resume.next.home ? "em casa contra" : "fora contra"} ${resume.next.opponent}`
                      : ""}
                  </small>
                  <ChevronRight size={20} />
                </Link>
                {resume.next ? (
                  <Link to="/pre-jogo" className="home-resume-play">
                    Jogar o próximo jogo
                    <ArrowRight size={16} aria-hidden />
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
        <div className="home-body">
          <section id="modos" className="home-section" aria-labelledby="home-modes-title">
            <h2 id="home-modes-title">{TITLES.modes}</h2>
            <ul className="home-mode-grid">
              {MODES.map((mode) => (
                <li key={mode.title}>
                  <Link to={mode.to} className="home-mode">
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
            <h2 id="home-first-title">{TITLES.steps}</h2>
            <ol>
              {STEPS.map(([title, text], i) => (
                <li key={title}>
                  <span aria-hidden="true">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <Link to="/new" className="home-button">
              Começar minha história
              <ArrowRight size={18} />
            </Link>
          </section>
          <Suspense fallback={null}>
            <Await promise={leagues}>{(resolved) => <HomeLeaguePulse leagues={resolved} />}</Await>
          </Suspense>
          <div className="home-guide-content">
            <Suspense fallback={null}>
              <HomeDetails />
            </Suspense>
          </div>
          <nav className="home-more-modes" aria-label="Outras formas de jogar">
            <span>Jogue do seu jeito</span>
            <Link to="/clube/novo">
              Criar meu próprio clube <ArrowRight size={15} />
            </Link>
            <Link to="/jogar-offline">
              Jogar offline <ArrowRight size={15} />
            </Link>
            <Link to="/visual">
              Ajustar gráficos e câmeras <ArrowRight size={15} />
            </Link>
            <Link to="/modo-carreira-de-jogador">
              {TITLES.playerGuide} <ArrowRight size={15} />
            </Link>
          </nav>
          <section className="home-final-cta">
            <div>
              <h2>
                A próxima decisão
                <br />é sua.
              </h2>
            </div>
            <div>
              <Link to={resume ? "/dashboard" : "/new"} className="home-button">
                {resume ? "Voltar ao meu clube" : "Assumir meu primeiro clube"}
                <ArrowRight size={19} />
              </Link>
              <p>
                Você pode começar como convidado.
                <br />
                <Link to="/auth">Entre na conta</Link> quando quiser usar a nuvem.
              </p>
            </div>
          </section>
        </div>
      </main>
      <div className="home-body">
        <SiteFooter path="/" />
      </div>
    </div>
  );
}
