// ============================================================================
//  customData.ts
//  Dados cadastrados pelo próprio usuário (clubes, jogadores e competições),
//  guardados no navegador. Permite personalizar nome, cores, escudo, uniforme,
//  estádio e força de qualquer clube, criar/editar/mover jogadores e montar
//  competições próprias — tudo aplicado sobre os dados oficiais do jogo.
// ============================================================================

import { CLUBS, LEAGUES, officialClubs } from "@/game/data/leagues";
import {
  badges,
  setClubStyle,
  type CrestStyle,
  type FansStyle,
  type KitStyle,
  type StadiumStyle,
} from "@/game/customStyle";
import type { Club, League, Player, Position } from "@/game/types";
import { scopedKey } from "@/lib/world-scope";
import { draftCustom, readCustom } from "./custom-data-storage";
export { readCustom } from "./custom-data-storage";
export { badgeFor } from "@/game/customStyle";

/** Dados do editor, por campanha. */
function key() {
  return scopedKey("manager3d.custom.v1");
}
/** Histórico de versões do editor (cópia antes de cada gravação). */
function snapsKey() {
  return scopedKey("manager3d.custom.snapshots.v1");
}
const MAX_SNAPSHOTS = 10;

export interface CustomSnapshot {
  version: number;
  savedAt: number;
  data: CustomData;
}

export interface ClubOverride {
  id: string;
  name: string;
  short: string;
  primary: string;
  secondary: string;
  /** imagem enviada pelo usuário (data URL) */
  badge?: string;
  /** força geral do clube (35-99), sobrepõe o valor oficial */
  force?: number;
  /** escudo vetorial customizado (usado quando não há imagem enviada) */
  crest?: CrestStyle;
  kit?: KitStyle;
  stadium?: StadiumStyle;
  fans?: FansStyle;
}

export interface CustomPlayer {
  id: string;
  clubId: string;
  name: string;
  pos: Position;
  age: number;
  ovr: number;
  contractYears: number;
  /** salário semanal em milhões */
  wage: number;
  /** valor de mercado em milhões */
  value: number;
  photo?: string;
  /** número da camisa (opcional; sorteado se ausente) */
  number?: number;
  nationality?: string;
  /** teto de evolução (0-99) */
  potential?: number;
  personality?: Player["personality"];
  /** atributos manuais (0-99); quando ausentes são derivados do overall */
  pace?: number;
  shooting?: number;
  passing?: number;
  defending?: number;
  physical?: number;
}

export type CompetitionFormat = "pontos-corridos" | "mata-mata" | "grupos-mata-mata";

export interface CustomCompetition {
  id: string;
  name: string;
  country: string;
  clubIds: string[];
  format: CompetitionFormat;
  /** quantidade de rebaixados (só relevante em pontos corridos) */
  relegated: number;
  /** vagas para torneios continentais */
  continentalSlots: number;
}

export interface CustomData {
  clubs: Record<string, ClubOverride>;
  players: CustomPlayer[];
  competitions: CustomCompetition[];
}

/** Versões anteriores do editor, da mais nova para a mais antiga. */
export function listCustomSnapshots(): CustomSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(snapsKey());
    const list = raw ? (JSON.parse(raw) as CustomSnapshot[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Guarda a versão atual antes de sobrescrever (editar gera cópia). */
function pushSnapshot(previous: CustomData) {
  if (typeof window === "undefined") return;
  const list = listCustomSnapshots();
  const snap: CustomSnapshot = {
    version: (list[0]?.version ?? 0) + 1,
    savedAt: Date.now(),
    data: previous,
  };
  try {
    window.localStorage.setItem(
      snapsKey(),
      JSON.stringify([snap, ...list].slice(0, MAX_SNAPSHOTS)),
    );
  } catch {
    /* espaço cheio: a gravação principal continua */
  }
}

/** Volta o editor para uma versão anterior. */
export function restoreCustomSnapshot(version: number): boolean {
  const snap = listCustomSnapshots().find((s) => s.version === version);
  if (!snap) return false;
  writeCustom(snap.data);
  return true;
}

/** Grava e aplica. Devolve false quando o aparelho não tem espaço para guardar. */
export function writeCustom(data: CustomData): boolean {
  if (typeof window === "undefined") return false;
  const previous = readCustom();
  const next = JSON.stringify(data);
  const changed = JSON.stringify(previous) !== next;
  let saved = true;
  try {
    // A edição vem antes da cópia, para a cópia não ocupar o lugar dela. Sem
    // espaço, nada antigo é apagado: a tela avisa e mantém o formulário.
    window.localStorage.setItem(key(), next);
    if (changed) pushSnapshot(previous);
  } catch {
    saved = false;
  }
  applyCustomToWorld();
  return saved;
}

export function upsertClub(override: ClubOverride) {
  const data = draftCustom();
  data.clubs[override.id] = override;
  return writeCustom(data);
}

export function removeClub(id: string) {
  const data = draftCustom();
  delete data.clubs[id];
  return writeCustom(data);
}

export function upsertPlayer(player: CustomPlayer) {
  const data = draftCustom();
  const i = data.players.findIndex((p) => p.id === player.id);
  if (i >= 0) data.players[i] = player;
  else data.players.push(player);
  return writeCustom(data);
}

export function removePlayer(id: string) {
  const data = draftCustom();
  data.players = data.players.filter((p) => p.id !== id);
  return writeCustom(data);
}

const POSITIONS: readonly string[] = ["GK", "DF", "MF", "FW"] satisfies Position[];
const CUSTOM_NUMBERS = [
  "contractYears",
  "wage",
  "value",
  "number",
  "potential",
  "pace",
  "shooting",
  "passing",
  "defending",
  "physical",
] as const;

/** The game works out what is missing from the level and the age, never the other way round. */
function isWholePlayer(p: Partial<CustomPlayer> | null): boolean {
  return (
    !!p &&
    POSITIONS.includes(p.pos ?? "") &&
    Number.isFinite(p.ovr) &&
    Number.isFinite(p.age) &&
    CUSTOM_NUMBERS.every((key) => p[key] === undefined || Number.isFinite(p[key]))
  );
}

export function customPlayersFor(clubId: string): CustomPlayer[] {
  return readCustom().players.filter((p) => p.clubId === clubId && isWholePlayer(p));
}

/* -------------------------------------------------------------------------- */
/*  Competições customizadas                                                  */
/* -------------------------------------------------------------------------- */

export function upsertCompetition(comp: CustomCompetition) {
  const data = draftCustom();
  const i = data.competitions.findIndex((c) => c.id === comp.id);
  if (i >= 0) data.competitions[i] = comp;
  else data.competitions.push(comp);
  return writeCustom(data);
}

export function removeCompetition(id: string) {
  const data = draftCustom();
  data.competitions = data.competitions.filter((c) => c.id !== id);
  return writeCustom(data);
}

/* -------------------------------------------------------------------------- */
/*  Escudos enviados pelo usuário                                             */
/* -------------------------------------------------------------------------- */

function remember(club: Club) {
  if (officialClubs.has(club.id)) return;
  officialClubs.set(club.id, {
    name: club.name,
    short: club.short,
    primary: club.primary,
    secondary: club.secondary,
    strength: club.strength,
  });
}

/** Devolve todos os clubes editados ao estado oficial (troca de campanha). */
export function revertCustomWorld() {
  for (const [id, snap] of officialClubs) {
    const club = CLUBS[id];
    if (club) Object.assign(club, snap);
  }
  officialClubs.clear();
  badges.clear();
  for (let i = LEAGUES.length - 1; i >= 0; i--) {
    if (LEAGUES[i]!.id.startsWith("custom-")) LEAGUES.splice(i, 1);
  }
}

/** aplica nome, cores, escudo, força, uniforme e estádio sobre os clubes do jogo */
export function applyCustomToWorld() {
  if (typeof window === "undefined") return;
  const data = readCustom();
  badges.clear();
  for (const o of Object.values(data.clubs)) {
    const club = CLUBS[o.id];
    if (!club) continue;
    remember(club);
    if (o.name.trim()) club.name = o.name.trim();
    if (o.short.trim()) club.short = o.short.trim().toUpperCase().slice(0, 4);
    if (o.primary) club.primary = o.primary;
    if (o.secondary) club.secondary = o.secondary;
    if (typeof o.force === "number")
      club.strength = Math.max(35, Math.min(99, Math.round(o.force)));
    if (o.badge) badges.set(o.id, o.badge);
    setClubStyle(o.id, {
      ...(o.crest ? { crest: o.crest } : {}),
      ...(o.kit ? { kit: o.kit } : {}),
      ...(o.stadium ? { stadium: o.stadium } : {}),
      ...(o.fans ? { fans: o.fans } : {}),
    });
  }

  applyCustomCompetitions(data.competitions);
}

/**
 * Registra competições customizadas como ligas jogáveis: os clubes escolhidos
 * entram numa liga própria (o motor de temporada trata como pontos corridos
 * independente do formato salvo; mata-mata e grupos ficam registrados como
 * metadado da competição para exibição e uso futuro).
 */
function applyCustomCompetitions(competitions: CustomCompetition[]) {
  for (const comp of competitions) {
    const clubs = comp.clubIds.map((id) => CLUBS[id]).filter(Boolean) as Club[];
    if (clubs.length < 2) continue;
    const league: League = {
      id: `custom-${comp.id}`,
      name: comp.name,
      country: comp.country || "Personalizado",
      flag: "🏆",
      clubs,
    };
    const idx = LEAGUES.findIndex((l) => l.id === league.id);
    if (idx >= 0) LEAGUES[idx] = league;
    else LEAGUES.push(league);
  }
}

/* -------------------------------------------------------------------------- */
/*  Importação / Exportação                                                   */
/* -------------------------------------------------------------------------- */

export function exportCustomJson(): string {
  return JSON.stringify(readCustom(), null, 2);
}

/** Por que um arquivo não entrou; a tela explica no idioma de quem lê. */
export type ImportProblem = "unreadable" | "notEditor" | "incomplete" | "noSpace";

const isText = (value: unknown): value is string => typeof value === "string" && value !== "";

/**
 * Valida e substitui os dados customizados a partir de um arquivo exportado.
 * Nada é trocado se faltar o que o jogo lê ao abrir: um registro pela metade
 * impediria o mundo de carregar.
 */
export function importCustomJson(raw: string): { ok: true } | { ok: false; error: ImportProblem } {
  const refuse = (error: ImportProblem) => ({ ok: false, error }) as const;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return refuse("unreadable");
  }
  if (typeof parsed !== "object" || parsed === null) return refuse("notEditor");
  const { clubs, players, competitions } = parsed as Partial<CustomData>;
  if (!clubs && !players && !competitions) return refuse("notEditor");
  if (clubs && (typeof clubs !== "object" || Array.isArray(clubs))) return refuse("notEditor");
  if ((players && !Array.isArray(players)) || (competitions && !Array.isArray(competitions)))
    return refuse("notEditor");
  const clean: CustomData = {
    clubs: clubs ?? {},
    players: players ?? [],
    competitions: competitions ?? [],
  };
  const complete =
    Object.values(clean.clubs).every(
      (c) => isText(c?.id) && typeof c.name === "string" && typeof c.short === "string",
    ) &&
    clean.players.every(
      (p) => isText(p?.id) && isText(p.clubId) && isText(p.name) && isWholePlayer(p),
    ) &&
    clean.competitions.every((c) => isText(c?.id) && isText(c.name) && Array.isArray(c.clubIds));
  if (!complete) return refuse("incomplete");
  return writeCustom(clean) ? { ok: true } : refuse("noSpace");
}

/* -------------------------------------------------------------------------- */
/*  Conversão para jogador do jogo                                            */
/* -------------------------------------------------------------------------- */

function attrsFor(pos: Position, ovr: number) {
  const c = (v: number) => Math.max(35, Math.min(99, Math.round(v)));
  if (pos === "GK")
    return {
      pace: c(ovr - 20),
      shooting: c(ovr - 40),
      passing: c(ovr - 12),
      defending: c(ovr),
      physical: c(ovr - 4),
    };
  if (pos === "DF")
    return {
      pace: c(ovr - 4),
      shooting: c(ovr - 25),
      passing: c(ovr - 8),
      defending: c(ovr + 4),
      physical: c(ovr + 3),
    };
  if (pos === "MF")
    return {
      pace: c(ovr - 2),
      shooting: c(ovr - 6),
      passing: c(ovr + 4),
      defending: c(ovr - 5),
      physical: c(ovr - 2),
    };
  return {
    pace: c(ovr + 3),
    shooting: c(ovr + 4),
    passing: c(ovr - 4),
    defending: c(ovr - 22),
    physical: c(ovr - 2),
  };
}

/** transforma um cadastro do usuário num jogador completo do jogo */
export function toGamePlayer(cp: CustomPlayer, number: number): Player {
  const derived = attrsFor(cp.pos, cp.ovr);
  return {
    id: cp.id,
    clubId: cp.clubId,
    name: cp.name,
    pos: cp.pos,
    age: cp.age,
    number: cp.number ?? number,
    ovr: cp.ovr,
    pace: cp.pace ?? derived.pace,
    shooting: cp.shooting ?? derived.shooting,
    passing: cp.passing ?? derived.passing,
    defending: cp.defending ?? derived.defending,
    physical: cp.physical ?? derived.physical,
    condition: 96,
    morale: 82,
    goals: 0,
    assists: 0,
    apps: 0,
    wage: cp.wage,
    value: cp.value,
    yellows: 0,
    suspended: false,
    injuryWeeks: 0,
    contractYears: cp.contractYears,
    ...(cp.potential !== undefined ? { potential: cp.potential } : {}),
    ...(cp.personality !== undefined ? { personality: cp.personality } : {}),
    ...(cp.nationality !== undefined ? { nationality: cp.nationality } : {}),
    ...(cp.photo !== undefined ? { photo: cp.photo } : {}),
  };
}
