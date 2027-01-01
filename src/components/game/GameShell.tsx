import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Briefcase,
  ChevronRight,
  Clapperboard,
  Coins,
  Dumbbell,
  FastForward,
  Gauge,
  History,
  Home,
  LayoutGrid,
  Medal,
  Menu,
  MessagesSquare,
  Newspaper,
  Play,
  Receipt,
  Search,
  Settings2,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Table2,
  Trophy,
  UserRound,
  Users,
  Wrench,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { restoreDialogFocus } from "@/lib/dialog-return-focus";
import { requestSignOut } from "@/lib/request-sign-out";

import AccessibilitySettings from "@/components/accessibility/AccessibilitySettings";
import { OfflineBar, SyncBadge } from "@/components/OfflineBar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CareerMoments } from "@/components/ui/special-moments";
import { useActiveTimeTracking } from "@/features/activity/useActiveTimeTracking";
import { CLUBS } from "@/game/data/leagues";
import { nextFixture } from "@/game/season";
import { useClubTheme } from "@/game/theme";
import type { CareerState } from "@/game/types";
import { useCareer, useSignedIn } from "@/hooks/useCareer";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useServiceWorker } from "@/hooks/useServiceWorker";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { useDrag } from "@use-gesture/react";
import { CommandPalette } from "./CommandPalette";
import { Crest } from "./Crest";
import { MENU_SWIPE } from "./menu-swipe";
import { revealInList } from "./reveal-in-list";
import { ShortcutsDialog } from "./ShortcutsDialog";
import "./career-interface.css";
import { CareerMasthead } from "./CareerCover";
const FreePlayBand = lazy(() => import("@/features/sandbox/FreePlayBand"));
const CareerTutorialDialog = lazy(() => import("./CareerTutorialDialog"));
const prepareMatch = () =>
  import("./stadium-loading").then((module) => module.preloadStadium()).catch(() => undefined);

const TABS: {
  to: string;
  key: string;
  icon: ComponentType<{ size?: number }>;
  group: string;
}[] = [
  { to: "/dashboard", key: "nav.panel", icon: Gauge, group: "Clube" },
  { to: "/club", key: "nav.central", icon: Home, group: "Clube" },
  { to: "/squad", key: "nav.squad", icon: Users, group: "Equipe" },
  { to: "/tactics", key: "nav.tactics", icon: LayoutGrid, group: "Equipe" },
  { to: "/training", key: "nav.training", icon: Dumbbell, group: "Equipe" },
  { to: "/league", key: "nav.league", icon: Table2, group: "Competição" },
  { to: "/cup", key: "nav.cups", icon: Trophy, group: "Competição" },
  { to: "/transfers", key: "nav.market", icon: ArrowLeftRight, group: "Mercado" },
  { to: "/scouting", key: "nav.scouting", icon: Search, group: "Mercado" },
  { to: "/finances", key: "nav.finances", icon: Coins, group: "Clube" },
  { to: "/board", key: "nav.board", icon: Briefcase, group: "Clube" },
  { to: "/stats", key: "nav.stats", icon: BarChart3, group: "Competição" },
  { to: "/news", key: "nav.news", icon: Newspaper, group: "Competição" },
  { to: "/history", key: "nav.history", icon: History, group: "Competição" },
  { to: "/carreira", key: "nav.coach", icon: Clapperboard, group: "Carreira" },
  { to: "/temporada-automatica", key: "nav.auto", icon: FastForward, group: "Carreira" },
  { to: "/conquistas", key: "nav.awards", icon: Medal, group: "Carreira" },
  { to: "/perfil", key: "nav.profile", icon: UserRound, group: "Carreira" },
  { to: "/assistente", key: "nav.ai", icon: Sparkles, group: "Extras" },
  { to: "/editor", key: "nav.editor", icon: Wrench, group: "Extras" },
  { to: "/chat", key: "nav.chat", icon: MessagesSquare, group: "Extras" },
  { to: "/loja", key: "nav.store", icon: ShoppingBag, group: "Extras" },
  { to: "/compras", key: "nav.purchases", icon: Receipt, group: "Extras" },
  { to: "/multiplayer", key: "nav.versus", icon: Swords, group: "Extras" },
  { to: "/replays", key: "nav.replays", icon: Clapperboard, group: "Extras" },
  { to: "/visual", key: "nav.visual", icon: SlidersHorizontal, group: "Extras" },
];

/** Coins, awards and matches against others: none of it counts in free play. */
const NOT_IN_FREE_PLAY = new Set(["/conquistas", "/loja", "/compras", "/multiplayer"]);

/** Atalhos mostrados na barra inferior do celular. */
const MOBILE = ["/dashboard", "/squad", "/tactics", "/transfers"];

const NAV_GROUPS = ["Equipe", "Competição", "Mercado", "Clube", "Carreira", "Extras"];
const GROUP_KEYS: Record<string, string> = {
  Equipe: "group.team",
  Competição: "group.competition",
  Mercado: "group.market",
  Clube: "group.club",
  Carreira: "group.career",
  Extras: "group.extras",
};

export function GameShell({
  career,
  children,
  quiet = false,
}: {
  career: CareerState | null;
  children: ReactNode;
  /** A scene covers the page: the news waits for its end instead of passing behind it. */
  quiet?: boolean;
}) {
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const signedIn = useSignedIn();
  const tutorialOwner = useAuthUserId();
  const { t, dir, lang } = useT();
  const screenCopy = careerScreenMessages(lang);
  const { sync } = useCareer();
  const shell = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLElement>(null);
  const bottomNav = useRef<HTMLElement>(null);
  const sideNav = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const navigatingFromMenu = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const tutorialTrigger = useRef<HTMLButtonElement>(null);
  const preferencesTrigger = useRef<HTMLButtonElement>(null);
  // deslizar o menu para fora fecha (gesto natural no celular)
  const bindMenuSwipe = useDrag(({ last, movement: [mx], velocity: [vx] }) => {
    const outward = dir === "rtl" ? mx : -mx;
    if (last && (outward > 70 || (outward > 20 && vx > 0.5))) setMenuOpen(false);
  }, MENU_SWIPE);
  const [menuQuery, setMenuQuery] = useState("");
  useEffect(() => {
    setMenuOpen(false);
    setMenuQuery("");
  }, [pathname]);
  // The list is taller than most screens; the page it is on is never left out of it.
  useEffect(() => {
    if (sideNav.current)
      revealInList(sideNav.current, sideNav.current.querySelector('[aria-current="page"]'));
  }, [pathname]);
  useEffect(() => {
    const measure = () => {
      shell.current?.style.setProperty(
        "--career-header-height",
        `${header.current?.getBoundingClientRect().height ?? 0}px`,
      );
      shell.current?.style.setProperty(
        "--career-footer-height",
        `${bottomNav.current?.getBoundingClientRect().height ?? 0}px`,
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    if (header.current) observer?.observe(header.current);
    if (bottomNav.current) observer?.observe(bottomNav.current);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [signOutError, setSignOutError] = useState<string | null>(null);
  useEffect(() => {
    try {
      if (localStorage.getItem("manager3d.career-density") === "compact") setDensity("compact");
    } catch {
      // The interface remains usable when browser storage is unavailable.
    }
  }, []);
  function changeDensity(value: "comfortable" | "compact") {
    setDensity(value);
    try {
      localStorage.setItem("manager3d.career-density", value);
    } catch {
      // Keep the preference for this session even without persistent storage.
    }
  }
  useServiceWorker();
  const club = career ? CLUBS[career.clubId] : undefined;
  // Without a club there is no match to play; the way on is the board's offers.
  const sacked = Boolean(career?.sacked);
  const fixture = career && !sacked ? nextFixture(career) : undefined;
  const freePlay = useSandboxSlot();
  const tabs = freePlay ? TABS.filter((tab) => !NOT_IN_FREE_PLAY.has(tab.to)) : TABS;
  const current = TABS.find((tab) => tab.to === pathname);
  const searchText = (value: string) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const matchingTabs = tabs.filter((tab) =>
    searchText(`${t(tab.key)} ${tab.to}`).includes(searchText(menuQuery)),
  );
  useClubTheme(club);
  useActiveTimeTracking(career, signedIn);

  function closeMenuForLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
      return;
    navigatingFromMenu.current = event.currentTarget.pathname !== pathname;
    setMenuOpen(false);
  }

  function navigationLinks(group: string, closeMenu = false) {
    return tabs
      .filter(
        (tab) =>
          tab.group === group &&
          tab.to !== "/dashboard" &&
          (!closeMenu || matchingTabs.includes(tab)),
      )
      .map((tab) => {
        const Icon = tab.icon;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            preload="intent"
            onClick={closeMenu ? closeMenuForLink : undefined}
            aria-current={pathname === tab.to ? "page" : undefined}
            className="career-nav-item"
          >
            <Icon size={17} aria-hidden="true" />
            <span>{t(tab.key)}</span>
            {pathname === tab.to && <ChevronRight size={14} aria-hidden="true" />}
          </Link>
        );
      });
  }

  const overview = (closeMenu = false) => (
    <Link
      to="/dashboard"
      onClick={closeMenu ? closeMenuForLink : undefined}
      className="career-nav-item career-nav-overview"
      aria-current={pathname === "/dashboard" ? "page" : undefined}
    >
      <Gauge size={19} aria-hidden="true" />
      <span>{t("nav.panel")}</span>
    </Link>
  );

  return (
    <div
      ref={shell}
      className="game-shell career-shell min-h-[100dvh] bg-background text-foreground"
      data-density={density}
    >
      <OfflineBar />
      <header ref={header} className="game-shell-header career-header">
        <div className="career-header-inner">
          <button
            type="button"
            className="career-menu-trigger"
            aria-label={t("nav.openMenu")}
            aria-expanded={menuOpen}
            aria-controls="career-mobile-menu"
            onClick={(event) => {
              menuTrigger.current = event.currentTarget;
              setMenuOpen(true);
            }}
          >
            <Menu size={21} aria-hidden="true" />
          </button>
          <Link
            to="/dashboard"
            className="career-brand"
            aria-label={`${club?.name ?? "Manager 3D"}, ${t("nav.panel")}`}
          >
            {club && <Crest club={club} size={37} />}
            <div className="min-w-0">
              <p className="truncate font-display text-sm sm:text-base">
                {club?.name ?? "Manager 3D"}
              </p>
              <p className="career-season">
                {career
                  ? `${t("shell.season")} ${career.season} · ${t("shell.round")} ${career.round}`
                  : t("shell.career")}
              </p>
            </div>
          </Link>
          <nav className="career-current-page" aria-label={t("nav.menu")}>
            <span>{t(GROUP_KEYS[current?.group ?? "Carreira"] ?? "group.career")}</span>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>
              {current
                ? t(current.key)
                : pathname === "/pre-jogo" && fixture
                  ? `${CLUBS[fixture.home]?.short} × ${CLUBS[fixture.away]?.short}`
                  : pathname === "/coletiva"
                    ? screenCopy.press
                    : "Manager 3D"}
            </strong>
          </nav>
          <div className="career-header-actions">
            <CommandPalette
              items={tabs.map((tab) => ({
                to: tab.to,
                label: t(tab.key),
                group: t(GROUP_KEYS[tab.group] ?? "group.extras"),
                search: searchText(t(tab.key)),
              }))}
            />
            <div className="hidden sm:block">
              <ShortcutsDialog />
            </div>
            <AccessibilitySettings className="career-icon-button" />
            <Button
              variant="ghost"
              size="icon"
              className="career-icon-button career-header-secondary"
              aria-label={screenCopy.tutorial}
              ref={tutorialTrigger}
              disabled={!career || tutorialOwner === undefined}
              onClick={() => setTutorialOpen(true)}
            >
              <BookOpen size={19} aria-hidden />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                ref={preferencesTrigger}
                className="career-icon-button"
                aria-label={t("shell.account")}
              >
                <Settings2 size={19} />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="career-preferences w-72 max-w-[calc(100vw-2rem)]"
              >
                <p className="mb-3 text-sm font-semibold">{screenCopy.account}</p>
                <p className="text-xs text-muted-foreground" id="career-density-label">
                  {t("shell.density")}
                </p>
                <div className="career-density" role="group" aria-labelledby="career-density-label">
                  <button
                    type="button"
                    aria-pressed={density === "comfortable"}
                    onClick={() => changeDensity("comfortable")}
                  >
                    {t("shell.comfortable")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={density === "compact"}
                    onClick={() => changeDensity("compact")}
                  >
                    {t("shell.compact")}
                  </button>
                </div>
                {career?.sandbox ? null : (
                  <div className="my-3">
                    <SyncBadge sync={sync} />
                  </div>
                )}
                {/* The phone header keeps one row; the guide stays reachable here. */}
                <DropdownMenuItem
                  className="career-header-overflow"
                  disabled={!career || tutorialOwner === undefined}
                  onSelect={() => setTutorialOpen(true)}
                >
                  <BookOpen size={16} aria-hidden />
                  {screenCopy.tutorial}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/visual">
                    <SlidersHorizontal size={16} />
                    {t("nav.visual")}
                  </Link>
                </DropdownMenuItem>
                {signedIn ? (
                  <DropdownMenuItem
                    onSelect={async () => {
                      setSignOutError(null);
                      const { error } = await requestSignOut();
                      if (error) {
                        setSignOutError(screenCopy.signOutFailed);
                        return;
                      }
                      void navigate({ to: "/" });
                    }}
                  >
                    {t("action.signOut")}
                  </DropdownMenuItem>
                ) : career?.sandbox ? null : (
                  <DropdownMenuItem asChild>
                    <Link to="/auth" search={{ next: pathname }}>
                      {t("action.saveCloud")}
                    </Link>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            {fixture && (
              <Link
                to="/match"
                preload="intent"
                onPointerEnter={() => {
                  void prepareMatch();
                }}
                onFocus={() => {
                  void prepareMatch();
                }}
                aria-label={t("action.play")}
                className="career-primary-button career-header-play"
              >
                <Play size={15} aria-hidden="true" />
                <span>{t("action.play")}</span>
              </Link>
            )}
            {sacked && pathname !== "/board" ? (
              <Link to="/board" className="career-primary-button career-header-play">
                <Briefcase size={15} aria-hidden="true" />
                <span>{screenCopy.offers}</span>
              </Link>
            ) : null}
          </div>
        </div>
      </header>
      {signOutError ? (
        <p role="alert" className="mx-auto max-w-7xl px-4 pt-3 text-sm text-destructive">
          {signOutError}
        </p>
      ) : null}

      <div className="career-workspace">
        <aside className="career-sidebar" aria-label={t("nav.menu")}>
          <nav ref={sideNav} aria-label={t("nav.menu")}>
            {overview()}
            {NAV_GROUPS.filter((group) => group !== "Extras").map((group) => (
              <div key={group} className="career-nav-group">
                <h2 className="career-nav-heading">{t(GROUP_KEYS[group] ?? "group.extras")}</h2>
                {navigationLinks(group)}
              </div>
            ))}
            <details className="career-nav-group" open={current?.group === "Extras" || undefined}>
              <summary className="career-nav-heading cursor-pointer">{t("group.extras")}</summary>
              {navigationLinks("Extras")}
            </details>
          </nav>
          <div className="career-sidebar-footer">
            <span className="career-manager-avatar">
              <UserRound size={18} />
            </span>
            <div>
              <p>{career?.managerName ?? screenCopy.coach}</p>
              <span>
                {career ? fillMessage(screenCopy.goal, { n: career.objective }) : screenCopy.start}
              </span>
            </div>
          </div>
        </aside>
        <div className="career-page">
          {freePlay ? (
            <Suspense fallback={null}>
              <FreePlayBand />
            </Suspense>
          ) : null}
          {signedIn === false && career && !career.sandbox && (
            <div className="career-save-note" data-compact={pathname !== "/dashboard" || undefined}>
              <span>{t("shell.localSave")}</span>
              <Link to="/auth" search={{ next: pathname }}>
                {t("shell.cloudSave")} <ChevronRight size={13} />
              </Link>
            </div>
          )}
          <main id="career-content" tabIndex={-1} className="page-enter career-content">
            {club && career && current && (
              <CareerMasthead
                key={pathname + club.id}
                path={pathname}
                club={club}
                career={career}
              />
            )}
            {children}
          </main>
        </div>
      </div>

      {/* The season simulator tells its own story; a card per round would cover it. */}
      {career && !quiet ? (
        <CareerMoments career={career} told={pathname === "/temporada-automatica"} />
      ) : null}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side={dir === "rtl" ? "right" : "left"}
          id="career-mobile-menu"
          className="career-menu-sheet"
          {...bindMenuSwipe()}
          style={{ touchAction: "pan-y" }}
          closeLabel={t("nav.closeMenu")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!navigatingFromMenu.current) menuTrigger.current?.focus();
            navigatingFromMenu.current = false;
          }}
        >
          <SheetTitle className="pe-12 font-display">{t("nav.menu")}</SheetTitle>
          <SheetDescription>{t("nav.menuHint")}</SheetDescription>
          <input
            type="search"
            className="career-mobile-search"
            aria-label={t("nav.search")}
            placeholder={t("common.search")}
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
          />
          <nav aria-label={t("nav.openMenu")} className="mt-4">
            {matchingTabs.some((tab) => tab.to === "/dashboard") ? overview(true) : null}
            {NAV_GROUPS.filter((group) =>
              matchingTabs.some((tab) => tab.group === group && tab.to !== "/dashboard"),
            ).map((group) => (
              <div key={group} className="career-nav-group">
                <h2 className="career-nav-heading">{t(GROUP_KEYS[group] ?? "group.extras")}</h2>
                {navigationLinks(group, true)}
              </div>
            ))}
            {matchingTabs.length === 0 ? (
              <p className="career-menu-empty" role="status">
                {t("common.empty")}
              </p>
            ) : null}
          </nav>
        </SheetContent>
      </Sheet>
      <nav ref={bottomNav} aria-label={t("nav.mobile")} className="career-bottom-nav">
        {MOBILE.map((path) => {
          const tab = TABS.find((item) => item.to === path);
          if (!tab) return null;
          const Icon = tab.icon;
          return (
            <Link key={path} to={path} aria-current={pathname === path ? "page" : undefined}>
              <Icon size={20} aria-hidden="true" />
              <span>{t(tab.key)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={(event) => {
            menuTrigger.current = event.currentTarget;
            setMenuOpen(true);
          }}
          aria-label={t("nav.openMenu")}
          aria-expanded={menuOpen}
          aria-controls="career-mobile-menu"
        >
          <Menu size={20} />
          <span>{t("nav.mobileMenu")}</span>
        </button>
      </nav>
      {tutorialOpen && career && tutorialOwner !== undefined ? (
        <Suspense
          fallback={
            <span role="status" className="sr-only">
              {screenCopy.openingTutorial}…
            </span>
          }
        >
          <CareerTutorialDialog
            open={tutorialOpen}
            onOpenChange={setTutorialOpen}
            onReturnFocus={() =>
              restoreDialogFocus(
                // Phones open the guide from preferences; its own button is hidden there.
                tutorialTrigger.current?.offsetParent
                  ? tutorialTrigger.current
                  : preferencesTrigger.current,
                document.querySelector<HTMLElement>("main h1, #conteudo h1"),
              )
            }
            careerKey={`${career.sandbox ? "sandbox:" : ""}${tutorialOwner ?? "guest"}:${career.world?.seed ?? career.clubId}`}
            career={career}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
