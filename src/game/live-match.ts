import type { Player, Tactics } from "./types";
import { emptyStats } from "./sim-contracts";
import type {
  MatchSim,
  MatchStats,
  PlayerRating,
  Scorer,
  ShotRecord,
  Side,
  SimPlayer,
  SimView,
  TeamSetup,
  TeamTalkKind,
  MatchCheckpoint,
} from "./sim";
import type { WindVector } from "./ball-climate";
import type { VisualBallState } from "./visual-ball";
import type { MatchPhase, ShootoutKick, WeatherKind } from "./sim-rules";
import type {
  ContactPhysicsRevision,
  MatchExecutionContract,
  MatchRulesRevision,
} from "./match-execution-contract";
import type { PackedLiveSnapshot } from "./live-transport";
import { completeLandmarks, type Landmark, readLandmarks, scorersOf } from "./match-landmarks";
import {
  applyLivePlayerBuffer,
  createLivePlayerBuffer,
  createLivePlayerMetadata,
  createSnapshotBufferPool,
  isLiveSnapshotPacket,
  livePlayerBufferFromPacket,
  type LivePlayerMeta,
  type LiveSnapshotPacket,
  type SnapshotBufferPool,
} from "./live-match-buffer";

export interface LiveSnapshot {
  execution?: MatchExecutionContract;
  recovery?: { checkpointSeq: number; ticks: Array<[number, number]> };
  seq: number;
  sentAt: number;
  time: number;
  /** relógio formatado: 45+2', 90+3', 105', PEN */
  clock: string;
  phase: MatchPhase;
  shootout: ShootoutKick[];
  weather: WeatherKind;
  wind: WindVector;
  refName: string;
  players: SimPlayer[];
  ball: SimView["ball"];
  /** Pose opcional de apresentação calculada pelo Rapier no Worker. */
  visualBall?: VisualBallState;
  possession: Side;
  stats: Record<Side, MatchStats>;
  /**
   * O histórico só cruza a fronteira do Worker quando muda. A visualização
   * mantém o último histórico recebido entre snapshots de posição.
   */
  events?: MatchSim["events"];
  eventSeq: number;
  finished: boolean;
  subsUsed: Record<Side, number>;
}

const eventCache = new WeakMap<MatchSim, { seq: number; events: MatchSim["events"] }>();
const legacyPacketEvents = new WeakMap<MatchSim, { seq: number; events: MatchSim["events"] }>();

export interface LiveResult extends LiveSnapshot {
  ratings: PlayerRating[];
  scorers: Scorer[];
  shotMap: ShotRecord[];
}

export type LiveWorkerRequest =
  | {
      id: number;
      type: "startLive";
      home: TeamSetup;
      away: TeamSetup;
      seed: string;
      rulesRevision?: MatchRulesRevision | undefined;
      contactPhysicsRevision?: ContactPhysicsRevision | undefined;
      knockout?: boolean | undefined;
      weather?: WeatherKind | undefined;
      compact?: boolean;
    }
  | { id: number; type: "pauseLive"; paused: boolean }
  | { id: number; type: "speedLive"; speed: number }
  | { id: number; type: "tacticsLive"; side: Side; tactics: Tactics; expiresAt: number }
  | { id: number; type: "talkLive"; side: Side; kind: TeamTalkKind; expiresAt: number }
  | {
      id: number;
      type: "substituteLive";
      side: Side;
      outPid: string;
      incoming: Player;
      expiresAt: number;
    }
  | { id: number; type: "skipLive" }
  | { id: number; type: "stopLive" }
  | { id: number; type: "recycleLive"; session: number; slot: number; buffer: ArrayBuffer }
  | { id: number; type: "resyncLive" }
  | {
      id: number;
      type: "simulate";
      home: TeamSetup;
      away: TeamSetup;
      seed: string;
      rulesRevision?: MatchRulesRevision | undefined;
      contactPhysicsRevision?: ContactPhysicsRevision | undefined;
      knockout?: boolean | undefined;
      weather?: WeatherKind | undefined;
    }
  | {
      id: number;
      type: "autoSeason";
      leagues?: import("./types").League[];
      /** Clubs of the calendar that only the database has. */
      clubs?: import("./types").Club[];
      /** The page does not have the late leagues, so neither may the worker. */
      withoutPack?: boolean;
      career: import("./types").CareerState;
      maxWeeks: number;
      evaluatedAt: number;
    }
  | {
      id: number;
      type: "advance";
      /** The league of the career, when the game does not ship it. */
      leagues?: import("./types").League[];
      /** Clubs of the calendar that only the database has. */
      clubs?: import("./types").Club[];
      /** The page does not have the late leagues, so neither may the worker. */
      withoutPack?: boolean;
      evaluatedAt: number;
      career: import("./types").CareerState;
      result: { hg: number; ag: number };
      performances: import("./career").MatchPerformance[];
    };

export type LiveWorkerResponse =
  | { id: number; ok: true; type: "recovery"; checkpoint: MatchCheckpoint; checkpointSeq: number }
  | { id: number; ok: true; type: "ready" | "command"; result?: boolean }
  | { id: number; ok: true; type: "snapshot"; snapshot: LiveSnapshot }
  | { id: number; ok: true; type: "packedSnapshot"; snapshot: PackedLiveSnapshot }
  | { id: number; ok: true; type: "finished"; result: LiveResult }
  | { id: number; ok: true; type?: undefined; result: unknown }
  | {
      id: number;
      ok: false;
      error: string;
      code?: "invalid-command" | "queue-full" | "command-failed";
    };

export interface MatchRuntime extends SimView {
  readonly shootout?: readonly ShootoutKick[];
  events: MatchSim["events"];
  shotMap: ShotRecord[];
  scorers: Scorer[];
  /** Goals and dismissals of the whole match; `events` keeps the last lines only. */
  landmarks?: readonly Landmark[];
  subsUsed: Record<Side, number>;
  finished: boolean;
  eventSeq?: number;
  /** relógio formatado e fase (presentes na view ao vivo) */
  clock?: string;
  phase?: MatchPhase;
  playerRatings(): PlayerRating[];
  manOfTheMatch(): PlayerRating | null;
  possessionPct(): [number, number];
}

// SimPlayer is a flat data contract. Fixed field loads avoid general-purpose
// object enumeration in the hottest snapshot loop. Never reuse mutable copies.
function cloneSnapshotPlayer(p: SimPlayer): SimPlayer {
  const copy: SimPlayer = {
    id: p.id,
    side: p.side,
    name: p.name,
    number: p.number,
    pos: p.pos,
    x: p.x,
    z: p.z,
    vx: p.vx,
    vz: p.vz,
    slotX: p.slotX,
    slotZ: p.slotZ,
    pace: p.pace,
    shooting: p.shooting,
    passing: p.passing,
    defending: p.defending,
    physical: p.physical,
    stamina: p.stamina,
    action: p.action,
    actionT: p.actionT,
    actionDur: p.actionDur,
    pid: p.pid,
    goals: p.goals,
    assists: p.assists,
    shots: p.shots,
    passes: p.passes,
    tackles: p.tackles,
    saves: p.saves,
    onSince: p.onSince,
    minutes: p.minutes,
    yellows: p.yellows,
    sentOff: p.sentOff,
    injuryWeeks: p.injuryWeeks,
    interceptions: p.interceptions,
    offsides: p.offsides,
    foulsWon: p.foulsWon,
    pensScored: p.pensScored,
    pensMissed: p.pensMissed,
    xg: p.xg,
  };
  // The optional cosmetic fields are not present in every historical roster.
  if ("heightCm" in p) copy.heightCm = p.heightCm;
  if ("weightKg" in p) copy.weightKg = p.weightKg;
  return copy;
}

function copySimPlayer(current: SimPlayer, target: SimPlayer): void {
  current.id = target.id;
  current.side = target.side;
  current.name = target.name;
  current.number = target.number;
  current.pos = target.pos;
  current.x = target.x;
  current.z = target.z;
  current.vx = target.vx;
  current.vz = target.vz;
  current.slotX = target.slotX;
  current.slotZ = target.slotZ;
  current.pace = target.pace;
  current.shooting = target.shooting;
  current.passing = target.passing;
  current.defending = target.defending;
  current.physical = target.physical;
  current.stamina = target.stamina;
  current.action = target.action;
  current.actionT = target.actionT;
  current.actionDur = target.actionDur;
  current.pid = target.pid;
  current.goals = target.goals;
  current.assists = target.assists;
  current.shots = target.shots;
  current.passes = target.passes;
  current.tackles = target.tackles;
  current.saves = target.saves;
  current.onSince = target.onSince;
  current.minutes = target.minutes;
  current.yellows = target.yellows;
  current.sentOff = target.sentOff;
  current.injuryWeeks = target.injuryWeeks;
  current.interceptions = target.interceptions;
  current.offsides = target.offsides;
  current.foulsWon = target.foulsWon;
  current.pensScored = target.pensScored;
  current.pensMissed = target.pensMissed;
  current.xg = target.xg;
  if ("heightCm" in target) current.heightCm = target.heightCm;
  else if ("heightCm" in current) delete current.heightCm;
  if ("weightKg" in target) current.weightKg = target.weightKg;
  else if ("weightKg" in current) delete current.weightKg;
}

function copyMatchStats(target: MatchStats, source: MatchStats): void {
  target.goals = source.goals;
  target.shots = source.shots;
  target.onTarget = source.onTarget;
  target.possessionTicks = source.possessionTicks;
  target.fouls = source.fouls;
  target.passes = source.passes;
  target.passesOk = source.passesOk;
  target.corners = source.corners;
  target.yellow = source.yellow;
  target.red = source.red;
  target.xg = source.xg;
  target.offsides = source.offsides;
  target.interceptions = source.interceptions;
  target.saves = source.saves;
  target.pens = source.pens;
}

function cloneMatchStats(source: MatchStats): MatchStats {
  return {
    goals: source.goals,
    shots: source.shots,
    onTarget: source.onTarget,
    possessionTicks: source.possessionTicks,
    fouls: source.fouls,
    passes: source.passes,
    passesOk: source.passesOk,
    corners: source.corners,
    yellow: source.yellow,
    red: source.red,
    xg: source.xg,
    offsides: source.offsides,
    interceptions: source.interceptions,
    saves: source.saves,
    pens: source.pens,
  };
}

function copyVisualBall(target: VisualBallState, source: VisualBallState): void {
  target.x = source.x;
  target.z = source.z;
  target.height = source.height;
  target.vx = source.vx;
  target.vy = source.vy;
  target.vz = source.vz;
  target.spin = source.spin;
}

function cloneVisualBall(source: VisualBallState): VisualBallState {
  return {
    x: source.x,
    z: source.z,
    height: source.height,
    vx: source.vx,
    vy: source.vy,
    vz: source.vz,
    spin: source.spin,
  };
}

function cloneExecutionContract(source: MatchExecutionContract): MatchExecutionContract {
  const copy: MatchExecutionContract = {
    revision: source.revision,
    physics: source.physics,
    perception: source.perception,
  };
  if (source.rulesRevision !== undefined) copy.rulesRevision = source.rulesRevision;
  if (source.contactPhysicsRevision !== undefined)
    copy.contactPhysicsRevision = source.contactPhysicsRevision;
  return copy;
}

export function snapshotMatch(
  sim: MatchSim,
  seq: number,
  visualBall?: VisualBallState,
  includeEvents = true,
): LiveSnapshot {
  const roster = sim.players;
  const players = new Array<SimPlayer>(roster.length);
  for (let i = 0; i < roster.length; i += 1) players[i] = cloneSnapshotPlayer(roster[i]!);
  return snapshotWithPlayers(sim, seq, visualBall, includeEvents, players);
}

function snapshotWithPlayers(
  sim: MatchSim,
  seq: number,
  visualBall: VisualBallState | undefined,
  includeEvents: boolean,
  players: SimPlayer[],
): LiveSnapshot {
  // Most snapshots only move players and the ball. Do not clone the historical
  // feed merely to discard it on the way to the structured-clone boundary.
  const eventId = sim.lastEventId;
  let events: MatchSim["events"] | undefined;
  if (includeEvents) {
    const cached = eventCache.get(sim);
    if (cached?.seq === eventId) {
      events = cached.events;
    } else {
      events = sim.events.map((event) => ({ ...event }));
      eventCache.set(sim, { seq: eventId, events });
    }
  }
  const shootoutLen = sim.shootout.length;
  const shootout = new Array<ShootoutKick>(shootoutLen);
  for (let i = 0; i < shootoutLen; i += 1) {
    const kick = sim.shootout[i]!;
    shootout[i] = { side: kick.side, name: kick.name, scored: kick.scored };
  }
  const snapshot: LiveSnapshot = {
    seq,
    execution: sim.executionContract(),
    sentAt: performance.now(),
    time: sim.time,
    clock: sim.clock(),
    phase: sim.phase,
    shootout,
    weather: sim.weather,
    wind: { x: sim.wind.x, z: sim.wind.z, strength01: sim.wind.strength01 },
    refName: sim.ref.name,
    players,
    ball: {
      x: sim.ball.x,
      z: sim.ball.z,
      vx: sim.ball.vx,
      vz: sim.ball.vz,
      holder: sim.ball.holder,
      height: sim.ball.height,
    },
    possession: sim.possession,
    stats: { home: cloneMatchStats(sim.stats.home), away: cloneMatchStats(sim.stats.away) },
    eventSeq: eventId,
    finished: sim.finished,
    subsUsed: { home: sim.subsUsed.home, away: sim.subsUsed.away },
  };
  if (visualBall) snapshot.visualBall = cloneVisualBall(visualBall);
  if (events) snapshot.events = events;
  return snapshot;
}

export function resultMatch(sim: MatchSim, seq: number, visualBall?: VisualBallState): LiveResult {
  return {
    ...snapshotMatch(sim, seq, visualBall),
    ratings: sim.playerRatings(),
    scorers: sim.scorers.map((item) => ({ ...item })),
    shotMap: sim.shotMap.map((item) => ({ ...item })),
  };
}

/** Compatibility adapter for the three-buffer protocol used by earlier clients. */
export function snapshotMatchPacket(
  sim: MatchSim,
  seq: number,
  options: {
    pool?: SnapshotBufferPool;
    rosterVersion?: number;
    includeMetadata?: boolean;
    visualBall?: VisualBallState;
  } = {},
): LiveSnapshotPacket {
  const pool = options.pool ?? createSnapshotBufferPool(3);
  const buffer = createLivePlayerBuffer(sim.players, pool.acquire(sim.players.length));
  const previous = legacyPacketEvents.get(sim);
  const added = previous
    ? sim.events.filter((event) => !previous.events.includes(event))
    : sim.events;
  legacyPacketEvents.set(sim, { seq: sim.lastEventId, events: sim.events.slice() });
  const {
    players: _players,
    events: _events,
    ...envelope
  } = snapshotWithPlayers(sim, seq, options.visualBall, false, []);
  return {
    ...envelope,
    type: "snapshot",
    rosterVersion: options.rosterVersion ?? 1,
    players: {
      positions: buffer.positions.buffer as ArrayBuffer,
      velocities: buffer.velocities.buffer as ArrayBuffer,
      states: buffer.states.buffer as ArrayBuffer,
    },
    ...(options.includeMetadata ? { metadata: createLivePlayerMetadata(sim.players) } : {}),
    ...((previous?.seq ?? 0) !== sim.lastEventId || added.length
      ? { eventDelta: { fromSeq: previous?.seq ?? 0, toSeq: sim.lastEventId, added } }
      : {}),
    bufferStarvation: pool.starvationCount(),
  };
}

/**
 * A dead-ball setup replaces the old scene composition. Blending across that
 * boundary makes immobile athletes skate and can move the ball through them.
 * Use fields already sent in compact snapshots; event history is optional.
 */
function beginsStagedRestart(
  next: LiveSnapshot,
  previous: WorkerMatchView,
  previousTargets: Float64Array,
) {
  const ball = next.ball;
  if (next.finished || ball.height > 0.24 || Math.hypot(ball.vx, ball.vz) > 0.25) return false;
  if (
    next.stats.home.corners > previous.stats.home.corners ||
    next.stats.away.corners > previous.stats.away.corners
  ) {
    return true;
  }
  for (const player of next.players) {
    const action = player.action;
    if (
      player.sentOff ||
      player.actionT <= 0 ||
      (action !== "freeKick" &&
        action !== "throwIn" &&
        action !== "penalty" &&
        action !== "goalKick" &&
        action !== "distribute") ||
      (player.x - ball.x) ** 2 + (player.z - ball.z) ** 2 > 4
    ) {
      continue;
    }
    const index = previous.players.findIndex((item) => item.id === player.id);
    if (index < 0) continue;
    const last = previous.players[index]!;
    // Quantized compact action timers can vary by a few milliseconds.
    if (last.action === action && player.actionT <= last.actionT + 0.1) continue;
    if (action === "goalKick" || action === "distribute") {
      // Collection from live play can use the same animation. Only a keeper
      // actually staged onto a stationary goal-kick spot should force a cut.
      const dx = player.x - previousTargets[index * 4 + 2]!;
      const dz = player.z - previousTargets[index * 4 + 3]!;
      if (
        player.pos !== "GK" ||
        ball.holder !== player.id ||
        Math.abs(ball.x) < 42 ||
        Math.abs(ball.z) > 9.2 ||
        dx * dx + dz * dz < 4
      ) {
        continue;
      }
    }
    return true;
  }
  return false;
}

export class WorkerMatchView implements MatchRuntime {
  time = 0;
  clock = "0'";
  phase: MatchPhase = "first";
  shootout: ShootoutKick[] = [];
  weather: WeatherKind = "clear";
  wind: WindVector = { x: 0, z: 0, strength01: 0 };
  refName = "";
  players: SimPlayer[] = [];
  ball = { x: 0, z: 0, vx: 0, vz: 0, holder: null as string | null, height: 0.12 };
  visualBall?: VisualBallState;
  possession: Side = "home";
  stats: Record<Side, MatchStats>;
  events: MatchSim["events"] = [];
  shotMap: ShotRecord[] = [];
  /** Complete with the final result; until then, read from the events. */
  scorers: Scorer[] = [];
  landmarks: readonly Landmark[] = [];
  /** `pid` of everyone who has been on the pitch: nobody comes back on. */
  readonly appeared = new Set<string>();
  subsUsed: Record<Side, number> = { home: 0, away: 0 };
  finished = false;
  eventSeq = 0;
  restartCameraCut = 0;
  private ratings: PlayerRating[] = [];
  // x/z at receipt and x/z at target, reused until the roster size changes.
  private positions = new Float64Array(0);
  private previousBall = { x: 0, z: 0, height: 0.12 };
  private targetBall = { x: 0, z: 0, height: 0.12 };
  private previousVisualBall: VisualBallState | null = null;
  private targetVisualBall: VisualBallState | null = null;
  private receivedAt = 0;
  private intervalMs = 100;
  private renderedAlpha = -1;
  private legacyMetadata: readonly LivePlayerMeta[] = [];
  private legacyPlayers: SimPlayer[] = [];
  private legacyBuffers: LiveSnapshotPacket["players"][] = [];
  private execution: MatchExecutionContract | undefined;
  private hasEventSnapshot = false;

  executionContract(): MatchExecutionContract | undefined {
    return this.execution && { ...this.execution };
  }

  constructor(
    public home: TeamSetup,
    public away: TeamSetup,
  ) {
    this.stats = { home: emptyStats(), away: emptyStats() };
  }

  apply(next: LiveSnapshot | LiveResult | LiveSnapshotPacket): ArrayBuffer[] {
    if (isLiveSnapshotPacket(next)) {
      this.legacyMetadata = next.metadata ?? this.legacyMetadata;
      if (!this.legacyMetadata.length)
        throw new RangeError("snapshot packet has no roster metadata");
      this.legacyPlayers = applyLivePlayerBuffer(
        this.legacyPlayers,
        this.legacyMetadata,
        livePlayerBufferFromPacket(next),
      );
      const { players: _buffers, metadata: _metadata, eventDelta, ...envelope } = next;
      const events =
        eventDelta && eventDelta.fromSeq === this.eventSeq
          ? [...this.events, ...eventDelta.added].slice(-80)
          : this.events;
      this.apply({ ...envelope, players: this.legacyPlayers, events });
      this.legacyBuffers.push(next.players);
      const recyclable = this.legacyBuffers.length > 2 ? this.legacyBuffers.shift() : undefined;
      return recyclable ? [recyclable.positions, recyclable.velocities, recyclable.states] : [];
    }
    const now = performance.now();
    const firstSnapshot = this.receivedAt === 0;
    if (!firstSnapshot) this.intervalMs = Math.max(50, Math.min(250, now - this.receivedAt));
    this.receivedAt = now;
    this.renderedAlpha = -1;
    // Older revisions move the ball and the new kickoff taker with the score.
    // From revision 10 the scored ball first flies into the net, and the
    // kickoff is its jump from there to the centre spot.
    const scored =
      next.stats.home.goals > this.stats.home.goals ||
      next.stats.away.goals > this.stats.away.goals;
    const lineUp = ((next.execution ?? this.execution)?.contactPhysicsRevision ?? 0) >= 10;
    // Only a goal takes the ball past this line, and only the kickoff brings it
    // back, so this holds even when the snapshots at the centre spot were lost.
    const leavesNet = lineUp && Math.abs(this.targetBall.x) >= 52.6 && Math.abs(next.ball.x) < 50;
    const kickoff =
      (scored && Math.abs(next.ball.x) < 50) ||
      leavesNet ||
      (next.phase !== this.phase &&
        (next.phase === "second" || next.phase === "et1" || next.phase === "et2"));
    // Revision 10 lines both teams up for a kickoff, so the whole scene cuts.
    const linedUp = kickoff && lineUp;
    const stagedRestart =
      !firstSnapshot && (linedUp || (!kickoff && beginsStagedRestart(next, this, this.positions)));
    if (stagedRestart) this.restartCameraCut += 1;
    const snapBall = firstSnapshot || kickoff || stagedRestart;
    const kickoffTaker = kickoff ? next.ball.holder : null;
    const previousPlayers = this.players;
    const nextPlayers = next.players;
    let rosterChanged = previousPlayers.length !== nextPlayers.length;
    if (!rosterChanged) {
      for (let index = 0; index < previousPlayers.length; index += 1) {
        if (previousPlayers[index]!.id !== nextPlayers[index]?.id) {
          rosterChanged = true;
          break;
        }
      }
    }
    if (this.positions.length !== nextPlayers.length * 4)
      this.positions = new Float64Array(nextPlayers.length * 4);
    const positions = this.positions;
    if (rosterChanged) {
      const players = new Array<SimPlayer>(nextPlayers.length);
      for (let index = 0; index < nextPlayers.length; index += 1) {
        const target = nextPlayers[index]!;
        this.appeared.add(target.pid);
        let previous: SimPlayer | undefined;
        if (!stagedRestart && target.id !== kickoffTaker) {
          for (let j = 0; j < previousPlayers.length; j += 1) {
            if (previousPlayers[j]!.id === target.id) {
              previous = previousPlayers[j]!;
              break;
            }
          }
        }
        const offset = index * 4;
        positions[offset] = previous?.x ?? target.x;
        positions[offset + 1] = previous?.z ?? target.z;
        positions[offset + 2] = target.x;
        positions[offset + 3] = target.z;
        players[index] = cloneSnapshotPlayer(target);
      }
      this.players = players;
    } else {
      for (let index = 0; index < nextPlayers.length; index += 1) {
        const target = nextPlayers[index]!;
        const current = previousPlayers[index]!;
        const snapPlayer = stagedRestart || target.id === kickoffTaker;
        const x = snapPlayer ? target.x : current.x;
        const z = snapPlayer ? target.z : current.z;
        const offset = index * 4;
        positions[offset] = x;
        positions[offset + 1] = z;
        positions[offset + 2] = target.x;
        positions[offset + 3] = target.z;
        copySimPlayer(current, target);
        current.x = x;
        current.z = z;
      }
    }
    const previousBall = snapBall ? next.ball : this.ball;
    this.previousBall.x = previousBall.x;
    this.previousBall.z = previousBall.z;
    this.previousBall.height = previousBall.height;
    this.targetBall.x = next.ball.x;
    this.targetBall.z = next.ball.z;
    this.targetBall.height = next.ball.height;
    this.ball.x = this.previousBall.x;
    this.ball.z = this.previousBall.z;
    this.ball.vx = next.ball.vx;
    this.ball.vz = next.ball.vz;
    this.ball.holder = next.ball.holder;
    this.ball.height = this.previousBall.height;
    if (next.visualBall) {
      // Three stable poses instead of three temporary objects per delivery.
      const previousVisualBall = snapBall ? next.visualBall : (this.visualBall ?? next.visualBall);
      if (this.previousVisualBall) copyVisualBall(this.previousVisualBall, previousVisualBall);
      else this.previousVisualBall = cloneVisualBall(previousVisualBall);
      if (this.targetVisualBall) copyVisualBall(this.targetVisualBall, next.visualBall);
      else this.targetVisualBall = cloneVisualBall(next.visualBall);
      // Mantém referências que uma cena R3F já recebeu apontando para a pose
      // atual. A cena também lê SimView por frame, mas esta estabilidade evita
      // uma câmera ou prop ficar preso no snapshot anterior.
      if (this.visualBall) copyVisualBall(this.visualBall, next.visualBall);
      else this.visualBall = cloneVisualBall(next.visualBall);
      this.visualBall.x = this.previousVisualBall.x;
      this.visualBall.z = this.previousVisualBall.z;
      this.visualBall.height = this.previousVisualBall.height;
    } else {
      delete this.visualBall;
      this.previousVisualBall = null;
      this.targetVisualBall = null;
    }
    this.time = next.time;
    if (next.execution) this.execution = cloneExecutionContract(next.execution);
    this.clock = next.clock;
    this.phase = next.phase;
    if (next.shootout.length > 0 || this.shootout.length > 0) {
      const shootoutLen = next.shootout.length;
      const shootout = new Array<ShootoutKick>(shootoutLen);
      for (let i = 0; i < shootoutLen; i += 1) {
        const kick = next.shootout[i]!;
        shootout[i] = { side: kick.side, name: kick.name, scored: kick.scored };
      }
      this.shootout = shootout;
    }
    this.weather = next.weather;
    this.wind.x = next.wind.x;
    this.wind.z = next.wind.z;
    this.wind.strength01 = next.wind.strength01;
    this.refName = next.refName;
    this.possession = next.possession;
    copyMatchStats(this.stats.home, next.stats.home);
    copyMatchStats(this.stats.away, next.stats.away);
    if (next.events && (!this.hasEventSnapshot || next.eventSeq !== this.eventSeq)) {
      // The older packet repeats the list it has when an event line was lost.
      if (next.events !== this.events) {
        const read = readLandmarks(this.landmarks, next.events, next.eventSeq, this.eventSeq);
        if (read !== this.landmarks) {
          this.landmarks = read;
          this.scorers = scorersOf(read);
        }
      }
      this.events = next.events.map((event) => ({ ...event }));
      this.hasEventSnapshot = true;
    }
    this.eventSeq = next.eventSeq;
    this.finished = next.finished;
    this.subsUsed.home = next.subsUsed.home;
    this.subsUsed.away = next.subsUsed.away;
    if ("ratings" in next) {
      this.ratings = next.ratings.map((rating) => ({ ...rating }));
      this.scorers = next.scorers.map((item) => ({ ...item }));
      this.landmarks = completeLandmarks(
        this.landmarks,
        this.scorers,
        (side) => (side === "home" ? this.home : this.away).short,
      );
      this.shotMap = next.shotMap.map((item) => ({ ...item }));
    }
    return [];
  }

  renderTick(now = performance.now()) {
    if (!Number.isFinite(now)) return;
    const alpha = Math.max(0, Math.min(1, (now - this.receivedAt) / this.intervalMs));
    // Repeated rendering of an identical interpolation pose is unnecessary.
    // A new snapshot always invalidates this cache, including roster changes.
    if (alpha === this.renderedAlpha) return;
    this.renderedAlpha = alpha;
    for (let index = 0; index < this.players.length; index += 1) {
      const player = this.players[index]!;
      const offset = index * 4;
      const x = this.positions[offset]!;
      const z = this.positions[offset + 1]!;
      player.x = x + (this.positions[offset + 2]! - x) * alpha;
      player.z = z + (this.positions[offset + 3]! - z) * alpha;
    }
    this.ball.x = this.previousBall.x + (this.targetBall.x - this.previousBall.x) * alpha;
    this.ball.z = this.previousBall.z + (this.targetBall.z - this.previousBall.z) * alpha;
    this.ball.height =
      this.previousBall.height + (this.targetBall.height - this.previousBall.height) * alpha;
    if (this.visualBall && this.previousVisualBall && this.targetVisualBall) {
      this.visualBall.x =
        this.previousVisualBall.x + (this.targetVisualBall.x - this.previousVisualBall.x) * alpha;
      this.visualBall.z =
        this.previousVisualBall.z + (this.targetVisualBall.z - this.previousVisualBall.z) * alpha;
      this.visualBall.height =
        this.previousVisualBall.height +
        (this.targetVisualBall.height - this.previousVisualBall.height) * alpha;
      this.visualBall.vx =
        this.previousVisualBall.vx +
        (this.targetVisualBall.vx - this.previousVisualBall.vx) * alpha;
      this.visualBall.vy =
        this.previousVisualBall.vy +
        (this.targetVisualBall.vy - this.previousVisualBall.vy) * alpha;
      this.visualBall.vz =
        this.previousVisualBall.vz +
        (this.targetVisualBall.vz - this.previousVisualBall.vz) * alpha;
      this.visualBall.spin =
        this.previousVisualBall.spin +
        (this.targetVisualBall.spin - this.previousVisualBall.spin) * alpha;
    }
  }

  minute() {
    return Math.min(120, Math.floor(this.time / 60));
  }
  possessionPct(): [number, number] {
    const home = this.stats.home.possessionTicks;
    const away = this.stats.away.possessionTicks;
    const total = home + away || 1;
    return [Math.round((home / total) * 100), Math.round((away / total) * 100)];
  }
  playerRatings() {
    return this.ratings.map((rating) => ({ ...rating }));
  }
  manOfTheMatch() {
    return this.ratings.length
      ? this.ratings.reduce((best, rating) => (rating.rating > best.rating ? rating : best))
      : null;
  }
}
