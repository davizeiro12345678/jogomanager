/**
 * Titles, descriptions and search terms of the English and Spanish pages.
 * Only a prefixed address loads this file: seo.ts ships with every route, so
 * the text must stay out of the start-up of everyone who reads in Portuguese.
 */
import type { AddressLanguage } from "./localized-pages";

export type LocalizedMetadata = {
  readonly title: string;
  readonly description: string;
  readonly ogTitle?: string;
  readonly ogDescription?: string;
  /** Only the pages that publish an Article have one. */
  readonly headline?: string;
  /** Steps after the home page; `path` is the Portuguese one, the last is the page itself. */
  readonly trail: readonly { readonly name: string; readonly path: string }[];
  readonly keywords: readonly string[];
};

export const LOCALIZED_HOME_NAME: Record<AddressLanguage, string> = { en: "Home", es: "Inicio" };

/** Keyed by the Portuguese path, the one the router knows. */
export const LOCALIZED_METADATA: Record<
  AddressLanguage,
  Readonly<Record<string, LocalizedMetadata>>
> = {
  en: {
    "/": {
      title: "Free 3D football manager game, online in your browser",
      description:
        "Pick a club, sign players, set your tactics and watch matches in 3D. A free soccer manager game for phone or PC, nothing to install, optional purchases.",
      trail: [],
      keywords: [
        "football manager game online free",
        "soccer manager games online",
        "football management games online",
        "free browser football manager game",
        "football manager game no download",
      ],
    },
    "/jogo-de-manager-de-futebol": {
      title: "How a 3D football management game works, step by step",
      description:
        "Choose a club, sign players, set the tactics, then watch the match in 3D or simulate it. How a free soccer management game plays, first season included.",
      headline: "A free football management game, online and in 3D",
      trail: [{ name: "Football management game", path: "/jogo-de-manager-de-futebol" }],
      keywords: [
        "football management games",
        "football club management game",
        "soccer manager games",
        "football manager browser game",
      ],
    },
    "/tabelas": {
      title: "Football league tables and standings for 12 leagues",
      description:
        "Tables, top scorers, assists, recent form, home and away records and absences for 12 soccer leagues, plus the chance to manage one of the clubs in 3D.",
      trail: [{ name: "League tables", path: "/tabelas" }],
      keywords: ["football league tables", "soccer standings", "football tables"],
    },
    "/tabelas/brasileirao-serie-a": {
      title: "Brasileirão table: Brazilian Serie A standings",
      description:
        "The Brazilian Serie A table with points, recent form, top scorers, assists and injuries, and the option to manage one of its clubs in a 3D career.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Brasileirão Serie A", path: "/tabelas/brasileirao-serie-a" },
      ],
      keywords: ["brasileirao table", "brasileirao standings", "brazil serie a table"],
    },
    "/tabelas/brasileirao-serie-b": {
      title: "Brazil Serie B table: standings and top scorers",
      description:
        "Brazil's second division in one page: Serie B table, recent form, top scorers, home and away records and absences. Then take one of the clubs up yourself.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Brasileirão Serie B", path: "/tabelas/brasileirao-serie-b" },
      ],
      keywords: ["brazil serie b table", "brazil serie b standings", "brazilian league table"],
    },
    "/tabelas/premier-league": {
      title: "Premier League table: standings, form and top scorers",
      description:
        "The Premier League table with the last five results, home and away records, top scorers, assists and injuries, and a way to manage one of its clubs.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Premier League", path: "/tabelas/premier-league" },
      ],
      keywords: ["premier league table", "premier league standings"],
    },
    "/tabelas/la-liga": {
      title: "La Liga table: Spanish league standings and top scorers",
      description:
        "See the Spanish league table, who is in form, how each side does at home and away, the top scorers and the injured players, then pick a club to manage.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "La Liga", path: "/tabelas/la-liga" },
      ],
      keywords: ["la liga table", "la liga standings", "spanish league table"],
    },
    "/tabelas/serie-a-italia": {
      title: "Serie A table: Italian league standings and scorers",
      description:
        "The Italian Serie A table with recent form, top scorers, assists, home and away records and absences, and the option to manage any of its clubs.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Serie A (Italy)", path: "/tabelas/serie-a-italia" },
      ],
      keywords: ["serie a table", "serie a standings", "italian league table"],
    },
    "/tabelas/bundesliga": {
      title: "Bundesliga table: German league standings and scorers",
      description:
        "Follow the German league: Bundesliga table, last five results, top scorers, assists and injuries, with home and away records side by side.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Bundesliga", path: "/tabelas/bundesliga" },
      ],
      keywords: ["bundesliga table", "bundesliga standings", "german league table"],
    },
    "/tabelas/ligue-1": {
      title: "Ligue 1 table: French league standings and top scorers",
      description:
        "The French Ligue 1 table, who is scoring, who is in form and who is out injured or suspended. Read it, then take charge of one of the clubs in 3D.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Ligue 1", path: "/tabelas/ligue-1" },
      ],
      keywords: ["ligue 1 table", "ligue 1 standings", "french league table"],
    },
    "/tabelas/liga-portugal": {
      title: "Liga Portugal table: Portuguese league standings",
      description:
        "The Portuguese league table with points, recent form, top scorers, assists and absences, and what the home and away records say about each club.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Liga Portugal", path: "/tabelas/liga-portugal" },
      ],
      keywords: ["liga portugal table", "liga portugal standings", "portuguese league table"],
    },
    "/tabelas/eredivisie": {
      title: "Eredivisie table: Dutch league standings and scorers",
      description:
        "The Dutch league at a glance: Eredivisie table, form over the last five matches, top scorers, assists and injured players, club by club.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Eredivisie", path: "/tabelas/eredivisie" },
      ],
      keywords: ["eredivisie table", "eredivisie standings", "dutch league table"],
    },
    "/tabelas/liga-argentina": {
      title: "Argentina league table: Primera División standings",
      description:
        "Argentina's top flight: league table, recent form, top scorers, assists, home and away records and absences, and a club of your choice to manage in 3D.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Argentina", path: "/tabelas/liga-argentina" },
      ],
      keywords: [
        "argentina league table",
        "argentina primera division standings",
        "argentine league table",
      ],
    },
    "/tabelas/mls": {
      title: "MLS standings: Major League Soccer table and scorers",
      description:
        "Major League Soccer standings with recent form, top scorers, assists, home and away records and injuries. Pick one of the clubs and manage it yourself.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "MLS", path: "/tabelas/mls" },
      ],
      keywords: ["mls standings", "mls table"],
    },
    "/tabelas/liga-mx": {
      title: "Liga MX standings: Mexican league table and top scorers",
      description:
        "Mexican league standings with points, recent form, top scorers, assists and absences for every Liga MX club, and the option to manage one of them.",
      trail: [
        { name: "League tables", path: "/tabelas" },
        { name: "Liga MX", path: "/tabelas/liga-mx" },
      ],
      keywords: ["liga mx standings", "liga mx table", "mexican league table"],
    },
    "/mercado-de-transferencias": {
      title: "Football transfer market guide: fees, wages and value",
      description:
        "How to buy and sell well in a soccer manager game: compare role, wages, price and replacement, add up the full cost and plan the transfer window.",
      headline: "The transfer market: how to sign players well",
      trail: [{ name: "Transfer market", path: "/mercado-de-transferencias" }],
      keywords: [
        "football transfer market",
        "how do football transfers work",
        "transfer window explained",
      ],
    },
    "/guias": {
      title: "Football management game guides: tactics and scouting",
      description:
        "Learn tactics, scouting, signings, finances and squad management, from choosing your first club to a ten-round plan for a 3D soccer manager career.",
      headline: "Football management game guides",
      trail: [{ name: "Guides", path: "/guias" }],
      keywords: ["football tactics guide", "soccer tactics guide", "how to manage a football team"],
    },
    "/melhores-formacoes": {
      title: "Best football (soccer) formations: 4-3-3, 4-2-3-1, 4-4-2",
      description:
        "Compare the 4-3-3, 4-2-3-1, 4-4-2 and 3-5-2: strengths, risks and half-time changes, and how to choose the shape that suits the players you have.",
      headline: "The best football formations",
      trail: [
        { name: "Guides", path: "/guias" },
        { name: "Best formations", path: "/melhores-formacoes" },
      ],
      keywords: [
        "best football formations",
        "best soccer formations",
        "soccer formations explained",
        "4-3-3 vs 4-2-3-1",
      ],
    },
    "/guia-de-scouting": {
      title: "Football scouting guide: how to assess a player",
      description:
        "Judge potential, per-90 stats, wages and total cost before you sign anyone. A practical soccer scouting guide for finding the right player for your squad.",
      headline: "Scouting guide: find talent before your rivals",
      trail: [
        { name: "Guides", path: "/guias" },
        { name: "Scouting guide", path: "/guia-de-scouting" },
      ],
      keywords: [
        "how to scout football players",
        "football scouting",
        "soccer scouting",
        "player scouting report",
      ],
    },
    "/dicas-de-gestao": {
      title: "How to manage a football club: planning the season",
      description:
        "Plan a season in a soccer management game: fixtures, rotation, board targets, budget, cash reserve and a mid-season review, with no promise of wins.",
      headline: "How to plan a club's season",
      trail: [
        { name: "Guides", path: "/guias" },
        { name: "Season planning", path: "/dicas-de-gestao" },
      ],
      keywords: [
        "how to manage a football club",
        "how to run a football club",
        "football club finances",
      ],
    },
    "/planejamento-de-elenco": {
      title: "Squad planning in football: scout reports and signings",
      description:
        "Use scout reports to compare position, overall, potential and value, then cost each transfer: fee, signing-on fee, agent commission and weekly wage.",
      headline: "Scouting and transfers: how to plan your squad",
      trail: [
        { name: "Guides", path: "/guias" },
        { name: "Squad planning", path: "/planejamento-de-elenco" },
      ],
      keywords: [
        "squad planning",
        "squad depth football",
        "football scout report",
        "football agent fees",
      ],
    },
    "/analise-de-partida-de-futebol": {
      title: "Football match analysis: how to read stats and xG",
      description:
        "What possession, shots, xG and passes say about a soccer match, what they leave out, and how to turn one number into a tactical test for the next game.",
      headline: "How to read a match through its statistics",
      trail: [
        { name: "Guides", path: "/guias" },
        { name: "Match analysis", path: "/analise-de-partida-de-futebol" },
      ],
      keywords: [
        "football match analysis",
        "how to analyse a football match",
        "how to analyze a soccer game",
        "football stats explained",
        "expected goals explained",
      ],
    },
    "/modo-carreira-de-jogador": {
      title: "Player career mode: create your own footballer",
      description:
        "Create a soccer player, choose a position and a club, train every week, decide the big moments and follow a football career season by season.",
      headline: "How player career mode works",
      trail: [{ name: "Player career", path: "/modo-carreira-de-jogador" }],
      keywords: [
        "player career mode",
        "football career simulator",
        "soccer career simulator",
        "create a player football game",
      ],
    },
    "/regras": {
      title: "Football (soccer) rules explained: offside, fouls, cards",
      description:
        "Offside, fouls, cards, penalties and substitutions in plain words, what the match simulation shows, and where to read the official Laws of the Game.",
      headline: "The rules of football: the basics, and what the simulation shows",
      trail: [{ name: "Rules", path: "/regras" }],
      keywords: [
        "football rules",
        "soccer rules explained",
        "offside rule in football",
        "offside rule in soccer",
        "laws of the game",
      ],
    },
    "/glossario-do-futebol": {
      title: "Football glossary: soccer terms and tactics explained",
      description:
        "From low block to false 9 and financial fair play: each tactics and management term explained in one line, and what it changes in your decisions.",
      headline: "Football and manager games: a glossary",
      trail: [{ name: "Glossary", path: "/glossario-do-futebol" }],
      keywords: [
        "football glossary",
        "soccer terms",
        "football terms",
        "soccer glossary",
        "what is a false 9",
      ],
    },
    "/jogar-offline": {
      title: "Offline football manager game: what works, how to save",
      description:
        "What works without a connection, where your career is saved, how to back it up and sync it, and what to check before you change to another phone or PC.",
      headline: "Saves, backup and offline play",
      trail: [{ name: "Offline and backup", path: "/jogar-offline" }],
      keywords: [
        "football games offline",
        "soccer games offline",
        "football games no wifi",
        "how to back up a game save",
      ],
    },
    "/comparativo-jogos-manager": {
      title: "How to choose a football manager game: six criteria",
      description:
        "Compare football and soccer manager games by decisions, career, 3D match, game modes, saving and price, and see where ours still falls behind.",
      headline: "How to choose a football manager game",
      trail: [{ name: "Choosing a manager game", path: "/comparativo-jogos-manager" }],
      keywords: [
        "football manager game comparison",
        "best football manager games",
        "which football manager game is best",
      ],
    },
    "/perguntas-frequentes": {
      title: "Football manager game FAQ: career, saves and 3D match",
      description:
        "Search answers about the free 3D soccer manager game: getting started, cloud saves, offline play, coins, tactics and a smoother 3D match on your phone.",
      trail: [{ name: "FAQ", path: "/perguntas-frequentes" }],
      keywords: ["football manager game", "frequently asked questions"],
    },
    "/produtos": {
      title: "Football game store: coins, scout reports, season pass",
      description:
        "Compare the optional packs of a free soccer manager game: coins, scout reports, training, injury treatment and season pass. You can play without buying.",
      trail: [{ name: "Store", path: "/produtos" }],
      keywords: ["in game purchases", "in game currency", "season pass"],
    },
    "/sobre": {
      title: "About Pro Football Manager 3D, a free online game",
      description:
        "What Pro Football Manager 3D is, how it works and who makes it: a free football (soccer) management game to play online, with matches in 3D.",
      headline: "About Pro Football Manager 3D",
      trail: [{ name: "About", path: "/sobre" }],
      keywords: ["3d football game online", "football manager game online"],
    },
    "/criador": {
      title: "The indie developer behind a 3D football manager game",
      description:
        "The story of a free soccer management game made by one independent developer: principles, how the simulation works, a timeline of updates and contact.",
      trail: [{ name: "Creator", path: "/criador" }],
      keywords: ["solo developer games", "indie football games"],
    },
    "/contato": {
      title: "Contact and support | Pro Football Manager 3D",
      description:
        "Write to us by email or on Discord. Find official support for careers and purchases, and what to include when you report a problem.",
      headline: "Contact and support",
      trail: [{ name: "Contact", path: "/contato" }],
      keywords: ["contact support", "contact us"],
    },
    "/privacidade": {
      title: "Privacy policy | Pro Football Manager 3D",
      description:
        "What data Pro Football Manager 3D stores, for how long, who it is shared with and how to ask us to delete your account and your career.",
      headline: "Privacy policy",
      trail: [{ name: "Privacy", path: "/privacidade" }],
      keywords: ["privacy policy"],
    },
    "/termos": {
      title: "Terms of use | Pro Football Manager 3D",
      description:
        "The rules for using Pro Football Manager 3D: account, chat conduct, store purchases, refunds, content you create and limits of liability.",
      headline: "Terms of use",
      trail: [{ name: "Terms", path: "/termos" }],
      keywords: ["terms of use", "terms of service"],
    },
  },
  es: {
    "/": {
      title: "Juego de mánager de fútbol en 3D, gratis y online",
      description:
        "Elige un club, ficha jugadores, arma tu táctica y mira los partidos en 3D. Un juego de DT gratis para teléfono o PC, sin instalar y con compras opcionales.",
      trail: [],
      keywords: [
        "mánager de fútbol online gratis",
        "juego de mánager de fútbol",
        "juego de dt de fútbol",
        "juegos de entrenador de fútbol",
        "juegos de mánager de fútbol sin descargar",
      ],
    },
    "/jogo-de-manager-de-futebol": {
      title: "Cómo funciona un juego de mánager de fútbol en 3D",
      description:
        "Elige un club, ficha jugadores, prepara la táctica y mira el partido en 3D o simúlalo. Así es tu primera temporada como entrenador o DT, gratis y online.",
      headline: "Juego de mánager de fútbol gratis, online y en 3D",
      trail: [{ name: "Juego de mánager de fútbol", path: "/jogo-de-manager-de-futebol" }],
      keywords: [
        "juegos de mánager de fútbol",
        "simulador de entrenador de fútbol online",
        "juego de director técnico de fútbol",
        "juego de entrenador de fútbol gratis",
      ],
    },
    "/tabelas": {
      title: "Clasificaciones de fútbol: tabla de posiciones de 12 ligas",
      description:
        "Tabla, goleadores, asistencias, forma reciente, rendimiento en casa y fuera y bajas de 12 ligas. Después, dirige uno de esos clubes en una carrera en 3D.",
      trail: [{ name: "Clasificaciones", path: "/tabelas" }],
      keywords: [
        "clasificaciones de fútbol",
        "tablas de posiciones fútbol",
        "clasificación ligas europeas",
      ],
    },
    "/tabelas/brasileirao-serie-a": {
      title: "Tabla del Brasileirão Serie A: clasificación y goleadores",
      description:
        "La tabla de la liga brasileña con puntos, forma reciente, goleadores, asistencias y lesionados, y la opción de dirigir a uno de sus clubes en 3D.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Brasileirão Serie A", path: "/tabelas/brasileirao-serie-a" },
      ],
      keywords: [
        "tabla brasileirao",
        "clasificación brasileirao",
        "tabla de posiciones brasileirao",
        "clasificación liga brasileña",
      ],
    },
    "/tabelas/brasileirao-serie-b": {
      title: "Tabla de la Serie B de Brasil: posiciones y goleadores",
      description:
        "La segunda división de Brasil en una página: tabla, forma reciente, goleadores, rendimiento en casa y fuera y bajas. Luego intenta ascender tú con un club.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Brasileirão Serie B", path: "/tabelas/brasileirao-serie-b" },
      ],
      keywords: ["tabla serie b brasil", "tabla brasileirao serie b"],
    },
    "/tabelas/premier-league": {
      title: "Clasificación de la Premier League: tabla y goleadores",
      description:
        "Tabla de posiciones de la Premier League con los últimos cinco resultados, números en casa y fuera, goleadores, asistencias y lesionados.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Premier League", path: "/tabelas/premier-league" },
      ],
      keywords: [
        "clasificación premier league",
        "tabla premier league",
        "tabla de posiciones premier league",
      ],
    },
    "/tabelas/la-liga": {
      title: "Clasificación de La Liga: tabla española y goleadores",
      description:
        "La clasificación de la liga española, quién llega en racha, cómo rinde cada equipo en casa y fuera, los goleadores y las bajas. Elige un club y dirígelo.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "La Liga", path: "/tabelas/la-liga" },
      ],
      keywords: ["clasificación la liga", "clasificación liga española", "tabla liga española"],
    },
    "/tabelas/serie-a-italia": {
      title: "Clasificación de la Serie A italiana: tabla y goleadores",
      description:
        "Tabla de posiciones de la Serie A de Italia con forma reciente, goleadores, asistencias, números en casa y fuera y bajas de cada equipo.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Serie A (Italia)", path: "/tabelas/serie-a-italia" },
      ],
      keywords: [
        "clasificación serie a italia",
        "tabla serie a italia",
        "clasificación liga italiana",
        "tabla liga italiana",
      ],
    },
    "/tabelas/bundesliga": {
      title: "Clasificación de la Bundesliga: tabla y goleadores",
      description:
        "Sigue la liga alemana: tabla de la Bundesliga, últimos cinco resultados, goleadores, asistencias y lesionados, con los números en casa y fuera.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Bundesliga", path: "/tabelas/bundesliga" },
      ],
      keywords: ["clasificación bundesliga", "tabla bundesliga", "tabla de posiciones bundesliga"],
    },
    "/tabelas/ligue-1": {
      title: "Clasificación de la Ligue 1 de Francia: tabla y goleadores",
      description:
        "La tabla de la liga francesa: quién marca más, quién está en racha y quién falta por lesión o sanción. Mírala y toma el mando de uno de los clubes.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Ligue 1", path: "/tabelas/ligue-1" },
      ],
      keywords: ["clasificación ligue 1", "tabla ligue 1 francia", "tabla de posiciones ligue 1"],
    },
    "/tabelas/liga-portugal": {
      title: "Clasificación de la liga portuguesa: tabla y goleadores",
      description:
        "Tabla de la Liga Portugal con puntos, forma reciente, goleadores, asistencias y bajas, y lo que dicen de cada club sus números en casa y fuera.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Liga Portugal", path: "/tabelas/liga-portugal" },
      ],
      keywords: ["clasificación liga portuguesa", "tabla liga portugal"],
    },
    "/tabelas/eredivisie": {
      title: "Clasificación de la Eredivisie: tabla de Países Bajos",
      description:
        "La liga de Países Bajos de un vistazo: tabla de la Eredivisie, forma en los últimos cinco partidos, goleadores, asistencias y lesionados.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Eredivisie", path: "/tabelas/eredivisie" },
      ],
      keywords: [
        "clasificación eredivisie",
        "tabla eredivisie",
        "tabla liga holandesa",
        "liga de países bajos",
      ],
    },
    "/tabelas/liga-argentina": {
      title: "Tabla de posiciones de la Liga Argentina y goleadores",
      description:
        "Posiciones de la Liga Profesional argentina, forma reciente, goleadores, asistencias, números de local y visitante y bajas de cada equipo.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Liga Argentina", path: "/tabelas/liga-argentina" },
      ],
      keywords: [
        "tabla liga argentina",
        "tabla de posiciones liga argentina",
        "posiciones liga profesional",
        "clasificación liga argentina",
      ],
    },
    "/tabelas/mls": {
      title: "Tabla de posiciones de la MLS: clasificación y goleadores",
      description:
        "La Major League Soccer de Estados Unidos: tabla, forma reciente, goleadores, asistencias, números en casa y fuera y lesionados de cada club.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "MLS", path: "/tabelas/mls" },
      ],
      keywords: ["tabla mls", "clasificación mls", "tabla de posiciones mls"],
    },
    "/tabelas/liga-mx": {
      title: "Tabla general de la Liga MX: posiciones y goleadores",
      description:
        "Posiciones de la Liga MX con puntos, forma reciente, goleadores, asistencias y bajas de cada club. Después, conviértete en el DT de uno de ellos.",
      trail: [
        { name: "Clasificaciones", path: "/tabelas" },
        { name: "Liga MX", path: "/tabelas/liga-mx" },
      ],
      keywords: [
        "tabla general liga mx",
        "tabla liga mx",
        "tabla de posiciones liga mx",
        "goleadores liga mx",
      ],
    },
    "/mercado-de-transferencias": {
      title: "Mercado de fichajes: cómo fichar bien y cuánto cuesta",
      description:
        "Compara función, salario, precio y reemplazo antes de fichar o vender. Guía del mercado de fichajes, o de pases, con costo total y plan de presupuesto.",
      headline: "Mercado de fichajes: cómo fichar bien",
      trail: [{ name: "Mercado de fichajes", path: "/mercado-de-transferencias" }],
      keywords: [
        "mercado de fichajes",
        "mercado de pases",
        "cómo funciona el mercado de fichajes",
        "cómo funciona el mercado de pases",
        "cláusula de rescisión fútbol",
      ],
    },
    "/guias": {
      title: "Guías de mánager de fútbol: táctica, fichajes y ojeo",
      description:
        "Aprende táctica, ojeo, fichajes, finanzas y manejo de la plantilla: desde elegir tu primer club hasta un plan de diez jornadas para tu carrera en 3D.",
      headline: "Guías de mánager de fútbol",
      trail: [{ name: "Guías", path: "/guias" }],
      keywords: ["tácticas de fútbol", "cómo dirigir un equipo de fútbol"],
    },
    "/melhores-formacoes": {
      title: "Mejores formaciones de fútbol: 4-3-3, 4-2-3-1 y 4-4-2",
      description:
        "Compara 4-3-3, 4-2-3-1, 4-4-2 y 3-5-2: puntos fuertes, riesgos y ajustes en el descanso para elegir el sistema de juego que le conviene a tu plantilla.",
      headline: "Las mejores formaciones de fútbol",
      trail: [
        { name: "Guías", path: "/guias" },
        { name: "Mejores formaciones", path: "/melhores-formacoes" },
      ],
      keywords: [
        "mejores formaciones de fútbol",
        "mejores formaciones de fútbol 11",
        "formaciones de fútbol",
        "sistemas de juego fútbol 11",
      ],
    },
    "/guia-de-scouting": {
      title: "Cómo evaluar a un jugador de fútbol: guía de scouting",
      description:
        "Qué mira un ojeador, o visor, antes de fichar: potencial, estadísticas por 90 minutos, salario y costo total. Guía práctica para encontrar refuerzos.",
      headline: "Guía de scouting: encuentra talento antes que tus rivales",
      trail: [
        { name: "Guías", path: "/guias" },
        { name: "Guía de scouting", path: "/guia-de-scouting" },
      ],
      keywords: [
        "cómo evaluar a un jugador de fútbol",
        "scouting fútbol",
        "ojeador de fútbol",
        "visor de fútbol",
        "informe de scouting fútbol",
      ],
    },
    "/dicas-de-gestao": {
      title: "Gestión de un club de fútbol: planifica la temporada",
      description:
        "Planifica la temporada en un juego de mánager: calendario, rotaciones, objetivos de la directiva, presupuesto y reserva de caja, sin prometer victorias.",
      headline: "Cómo planificar la temporada de un club",
      trail: [
        { name: "Guías", path: "/guias" },
        { name: "Gestión de la temporada", path: "/dicas-de-gestao" },
      ],
      keywords: ["gestión de un club de fútbol", "gestión deportiva fútbol"],
    },
    "/planejamento-de-elenco": {
      title: "Cómo planificar la plantilla de fútbol: ojeo y fichajes",
      description:
        "Usa los informes de ojeador para comparar posición, nivel general, potencial y valor, y suma traspaso, prima, comisión y salario semanal.",
      headline: "Ojeo y fichajes: cómo planificar tu plantilla",
      trail: [
        { name: "Guías", path: "/guias" },
        { name: "Planificación de la plantilla", path: "/planejamento-de-elenco" },
      ],
      keywords: [
        "planificación plantilla fútbol",
        "planificación deportiva fútbol",
        "traspasos fútbol",
      ],
    },
    "/analise-de-partida-de-futebol": {
      title: "Cómo analizar un partido de fútbol: estadísticas y xG",
      description:
        "Qué dicen la posesión, los tiros, el xG (goles esperados) y los pases, y cómo convertir un dato en una prueba táctica para el próximo partido.",
      headline: "Cómo analizar un partido con las estadísticas",
      trail: [
        { name: "Guías", path: "/guias" },
        { name: "Análisis de partido", path: "/analise-de-partida-de-futebol" },
      ],
      keywords: [
        "cómo analizar un partido de fútbol",
        "análisis de un partido de fútbol",
        "estadísticas de un partido de fútbol",
        "qué es xg en fútbol",
        "goles esperados",
      ],
    },
    "/modo-carreira-de-jogador": {
      title: "Modo carrera de jugador: crea tu futbolista",
      description:
        "Crea un futbolista, elige posición y club, entrena cada semana, decide las jugadas importantes y sigue su carrera temporada a temporada.",
      headline: "Cómo funciona el modo carrera de jugador",
      trail: [{ name: "Carrera de jugador", path: "/modo-carreira-de-jogador" }],
      keywords: [
        "modo carrera jugador",
        "simulador de carrera de futbolista online",
        "juego de carrera de futbolista",
        "juego de ser futbolista",
        "juego de crear jugador de fútbol",
      ],
    },
    "/regras": {
      title: "Reglas del fútbol: fuera de juego, faltas y tarjetas",
      description:
        "Fuera de juego, también llamado fuera de lugar o posición adelantada, faltas, tarjetas, penales y cambios, y qué parte de todo eso simula el juego.",
      headline: "Reglas del fútbol: lo básico y lo que muestra la simulación",
      trail: [{ name: "Reglas", path: "/regras" }],
      keywords: [
        "reglas del fútbol",
        "reglas básicas del fútbol",
        "qué es el fuera de juego",
        "regla fuera de lugar",
        "posición adelantada",
        "qué es el offside",
      ],
    },
    "/glossario-do-futebol": {
      title: "Glosario de fútbol: términos tácticos y de gestión",
      description:
        "De bloque bajo a falso 9 y juego limpio financiero: cada término de táctica y gestión explicado en una línea, y qué cambia en tus decisiones.",
      headline: "Glosario del fútbol y de los juegos de gestión",
      trail: [{ name: "Glosario", path: "/glossario-do-futebol" }],
      keywords: [
        "glosario de fútbol",
        "términos de fútbol",
        "vocabulario de fútbol",
        "diccionario futbolero",
        "bloque bajo fútbol",
      ],
    },
    "/jogar-offline": {
      title: "Juego de fútbol sin internet: qué funciona y cómo guardar",
      description:
        "Qué puedes hacer sin conexión, dónde se guarda tu carrera, cómo hacer una copia de seguridad y qué revisar antes de cambiar de teléfono o computadora.",
      headline: "Partidas guardadas, copia de seguridad y juego sin conexión",
      trail: [{ name: "Sin conexión y copia de seguridad", path: "/jogar-offline" }],
      keywords: [
        "juegos de fútbol sin internet",
        "juegos de fútbol sin conexión",
        "juegos de mánager de fútbol offline",
      ],
    },
    "/comparativo-jogos-manager": {
      title: "Cómo elegir un juego de mánager de fútbol: seis criterios",
      description:
        "Compara juegos de mánager y de DT por decisiones, carrera, partido en 3D, modos, guardado y precio, y mira en qué se queda atrás todavía el nuestro.",
      headline: "Cómo elegir un juego de mánager de fútbol",
      trail: [{ name: "Elegir un juego de mánager", path: "/comparativo-jogos-manager" }],
      keywords: ["mejores juegos de mánager de fútbol", "juegos de mánager de fútbol gratis"],
    },
    "/perguntas-frequentes": {
      title: "Preguntas frecuentes: carrera, partido en 3D y guardado",
      description:
        "Busca respuestas sobre el juego de mánager de fútbol gratis: guardar en la nube, jugar sin conexión, usar monedas, armar tácticas y ver el 3D más fluido.",
      trail: [{ name: "Preguntas frecuentes", path: "/perguntas-frequentes" }],
      keywords: ["preguntas frecuentes", "mánager de fútbol online"],
    },
    "/produtos": {
      title: "Tienda del juego: monedas, informes y pase de temporada",
      description:
        "Compara los paquetes opcionales: monedas, informes de ojeador, entrenamiento, tratamiento de lesiones y pase de temporada. Puedes jugarlo todo sin comprar.",
      trail: [{ name: "Tienda", path: "/produtos" }],
      keywords: ["pase de temporada", "compras dentro del juego"],
    },
    "/sobre": {
      title: "Acerca de Pro Football Manager 3D, juego de fútbol gratis",
      description:
        "Qué es Pro Football Manager 3D, cómo funciona y quién lo hace: un juego de mánager de fútbol online y gratuito, con partidos en 3D.",
      headline: "Acerca de Pro Football Manager 3D",
      trail: [{ name: "Acerca del juego", path: "/sobre" }],
      keywords: ["juegos de fútbol 3d online", "mánager de fútbol"],
    },
    "/criador": {
      title: "El creador independiente de un juego de mánager en 3D",
      description:
        "La historia de un juego de mánager de fútbol gratis hecho por un desarrollador independiente: principios, simulación, historial de novedades y contacto.",
      trail: [{ name: "Creador", path: "/criador" }],
      keywords: ["juegos indie de fútbol", "creador de videojuegos"],
    },
    "/contato": {
      title: "Contacto y soporte | Pro Football Manager 3D",
      description:
        "Escríbenos por correo o en Discord. Encuentra el soporte oficial para carreras y compras, y qué datos enviar cuando reportes un problema.",
      headline: "Contacto y soporte",
      trail: [{ name: "Contacto", path: "/contato" }],
      keywords: ["contacto"],
    },
    "/privacidade": {
      title: "Política de privacidad | Pro Football Manager 3D",
      description:
        "Aviso de privacidad: qué datos guarda Pro Football Manager 3D, por cuánto tiempo, con quién se comparten y cómo pedir que borremos tu cuenta y tu carrera.",
      headline: "Política de privacidad",
      trail: [{ name: "Privacidad", path: "/privacidade" }],
      keywords: ["política de privacidad", "aviso de privacidad"],
    },
    "/termos": {
      title: "Términos de uso | Pro Football Manager 3D",
      description:
        "Términos y condiciones de Pro Football Manager 3D: cuenta, conducta en el chat, compras en la tienda, reembolsos, contenido que creas y responsabilidad.",
      headline: "Términos de uso",
      trail: [{ name: "Términos", path: "/termos" }],
      keywords: ["términos de uso", "términos y condiciones"],
    },
  },
};
