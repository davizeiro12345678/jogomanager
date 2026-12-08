/** Monta um time completo (elenco + escalação) só a partir do id do clube. */
import { pickLineup } from "./career-lineup";
import { buildReadySquad } from "./career-squad";
import { NAMED_SQUADS } from "./data/squads";
import { safeClub } from "./squad";
import type { TeamSetup } from "./sim";
import type { FormationKey, Player } from "./types";

export type Difficulty = "facil" | "normal" | "dificil";

type CachedTeam = {
  id: string;
  name: string;
  short: string;
  primary: string;
  secondary: string;
  league: string;
  strength: number;
  namedSquad: string | undefined;
  formation: FormationKey;
  players: Player[];
  bench: Player[];
  morale: number;
};
const READY_TEAM_CACHE_LIMIT = 32;
const readyTeams = new Map<string, CachedTeam>();

function clonePlayer(p: Player): Player {
  const copy: Player = {
    id: p.id,
    clubId: p.clubId,
    name: p.name,
    pos: p.pos,
    age: p.age,
    number: p.number,
    ovr: p.ovr,
    pace: p.pace,
    shooting: p.shooting,
    passing: p.passing,
    defending: p.defending,
    physical: p.physical,
    condition: p.condition,
    morale: p.morale,
    goals: p.goals,
    assists: p.assists,
    apps: p.apps,
    wage: p.wage,
    value: p.value,
    yellows: p.yellows,
    suspended: p.suspended,
    injuryWeeks: p.injuryWeeks,
  };
  if (p.developmentBase !== undefined) copy.developmentBase = p.developmentBase;
  if (p.developmentDelta !== undefined) copy.developmentDelta = p.developmentDelta;
  if (p.detailedAttributes !== undefined) copy.detailedAttributes = p.detailedAttributes;
  if (p.potential !== undefined) copy.potential = p.potential;
  if (p.personality !== undefined) copy.personality = p.personality;
  if (p.form !== undefined) copy.form = p.form;
  if (p.contractYears !== undefined) copy.contractYears = p.contractYears;
  if (p.releaseClause !== undefined) copy.releaseClause = p.releaseClause;
  if (p.injuryType !== undefined) copy.injuryType = p.injuryType;
  if (p.unhappy !== undefined) copy.unhappy = p.unhappy;
  if (p.nationality !== undefined) copy.nationality = p.nationality;
  if (p.photo !== undefined) copy.photo = p.photo;
  if (p.rosterSource !== undefined) copy.rosterSource = p.rosterSource;
  if (p.sourcePlayerId !== undefined) copy.sourcePlayerId = p.sourcePlayerId;
  if (p.sourceProvider !== undefined) copy.sourceProvider = p.sourceProvider;
  if (p.sourceExternalId !== undefined) copy.sourceExternalId = p.sourceExternalId;
  if (p.sourceIdentityAliases !== undefined) copy.sourceIdentityAliases = p.sourceIdentityAliases;
  if (p.birthDate !== undefined) copy.birthDate = p.birthDate;
  return copy;
}

export function buildTeamSetup(
  clubId: string,
  formation: FormationKey = "4-3-3",
  mentality = 2,
  pressing = 1,
  opts?: { cpu?: boolean; morale?: number; tacticalAiRevision?: 2 | 3 },
): TeamSetup {
  const club = safeClub(clubId);
  const namedSquad = NAMED_SQUADS[clubId];
  let team = readyTeams.get(clubId);
  if (
    !team ||
    team.id !== club.id ||
    team.name !== club.name ||
    team.short !== club.short ||
    team.primary !== club.primary ||
    team.secondary !== club.secondary ||
    team.league !== club.league ||
    team.strength !== club.strength ||
    team.namedSquad !== namedSquad ||
    team.formation !== formation
  ) {
    const squad = buildReadySquad(clubId);
    const { lineup } = pickLineup(squad, formation);
    const byId = new Map(squad.map((player) => [player.id, player]));
    const players = lineup.map((id) => byId.get(id)!).filter(Boolean);
    const lineupIds = new Set(lineup);
    const bench = squad.filter((player) => !lineupIds.has(player.id));
    const totalMorale = squad.reduce((sum, player) => sum + (player.morale ?? 70), 0);
    team = {
      id: club.id,
      name: club.name,
      short: club.short,
      primary: club.primary,
      secondary: club.secondary,
      league: club.league,
      strength: club.strength,
      namedSquad,
      formation,
      players,
      bench,
      morale: Math.round(totalMorale / Math.max(1, squad.length)),
    };
    if (!readyTeams.has(clubId) && readyTeams.size === READY_TEAM_CACHE_LIMIT)
      readyTeams.delete(readyTeams.keys().next().value!);
    readyTeams.set(clubId, team);
  }
  // Catalog players are flat records. Each match still owns its mutable copy.
  const playersLen = team.players.length;
  const players = new Array<Player>(playersLen);
  for (let i = 0; i < playersLen; i += 1) players[i] = clonePlayer(team.players[i]!);
  const benchLen = team.bench.length;
  const bench = new Array<Player>(benchLen);
  for (let i = 0; i < benchLen; i += 1) bench[i] = clonePlayer(team.bench[i]!);
  const setup: TeamSetup = {
    clubId,
    name: team.name,
    short: team.short,
    primary: team.primary,
    secondary: team.secondary,
    players,
    tactics: { formation, mentality, pressing, width: 1, tempo: 1 },
    bench,
    morale: opts?.morale ?? team.morale,
    cpu: opts?.cpu ?? true,
  };
  if (opts?.tacticalAiRevision !== undefined) setup.tacticalAiRevision = opts.tacticalAiRevision;
  return setup;
}

/** A dificuldade muda a postura do adversário controlado pelo computador. */
export function aiTactics(d: Difficulty) {
  if (d === "facil") return { mentality: 1, pressing: 0 };
  if (d === "dificil") return { mentality: 3, pressing: 2 };
  return { mentality: 2, pressing: 1 };
}
