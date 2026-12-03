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
      career: import("./types").CareerState;
      maxWeeks: number;
      evaluatedAt: number;
    }
  | {
      id: number;
      type: "advance";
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
  events: MatchSim["events"];
  shotMap: ShotRecord[];
  scorers: Scorer[];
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
  const snapshot: LiveSnapshot = {
    seq,
    execution: sim.executionContract(),
    sentAt: performance.now(),
    time: sim.time,
    clock: sim.clock(),
    phase: sim.phase,
    shootout: sim.shootout.map((kick) => ({ ...kick })),
    weather: sim.weather,
    wind: { ...sim.wind },
    refName: sim.ref.name,
    players,
    ball: { ...sim.ball },
    possession: sim.possession,
    stats: { home: { ...sim.stats.home }, away: { ...sim.stats.away } },
    eventSeq: eventId,
    finished: sim.finished,
    subsUsed: { ...sim.subsUsed },
  };
  if (visualBall) snapshot.visualBall = { ...visualBall };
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
  scorers: Scorer[] = [];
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
    // Scoring moves the ball and the new kickoff taker together. The score
    // travels with every frame, including snapshots without event history.
    const kickoff =
      next.stats.home.goals > this.stats.home.goals ||
      next.stats.away.goals > this.stats.away.goals ||
      (next.phase !== this.phase &&
        (next.phase === "second" || next.phase === "et1" || next.phase === "et2"));
    const stagedRestart =
      !firstSnapshot && !kickoff && beginsStagedRestart(next, this, this.positions);
    if (stagedRestart) this.restartCameraCut += 1;
    const snapBall = firstSnapshot || kickoff || stagedRestart;
    const kickoffTaker = kickoff ? next.ball.holder : null;
    const previousPlayers = this.players;
    const nextPlayers = next.players;
    const rosterChanged =
      previousPlayers.length !== nextPlayers.length ||
      previousPlayers.some((player, index) => player.id !== nextPlayers[index]?.id);
    if (this.positions.length !== nextPlayers.length * 4)
      this.positions = new Float64Array(nextPlayers.length * 4);
    const positions = this.positions;
    if (rosterChanged) {
      this.players = nextPlayers.map((target, index) => {
        const previous =
          stagedRestart || target.id === kickoffTaker
            ? undefined
            : previousPlayers.find((player) => player.id === target.id);
        const offset = index * 4;
        positions[offset] = previous?.x ?? target.x;
        positions[offset + 1] = previous?.z ?? target.z;
        positions[offset + 2] = target.x;
        positions[offset + 3] = target.z;
        return { ...target };
      });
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
        Object.assign(current, target);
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
    Object.assign(this.ball, next.ball, this.previousBall);
    if (next.visualBall) {
      // Three stable poses instead of three temporary objects per delivery.
      this.previousVisualBall ??= { ...next.visualBall };
      const previousVisualBall = snapBall ? next.visualBall : (this.visualBall ?? next.visualBall);
      Object.assign(this.previousVisualBall, previousVisualBall);
      this.targetVisualBall ??= { ...next.visualBall };
      Object.assign(this.targetVisualBall, next.visualBall);
      // Mantém referências que uma cena R3F já recebeu apontando para a pose
      // atual. A cena também lê SimView por frame, mas esta estabilidade evita
      // uma câmera ou prop ficar preso no snapshot anterior.
      this.visualBall ??= { ...next.visualBall };
      Object.assign(this.visualBall, next.visualBall);
      this.visualBall.x = this.previousVisualBall.x;
      this.visualBall.z = this.previousVisualBall.z;
      this.visualBall.height = this.previousVisualBall.height;
    } else {
      delete this.visualBall;
      this.previousVisualBall = null;
      this.targetVisualBall = null;
    }
    this.time = next.time;
    if (next.execution) this.execution = { ...next.execution };
    this.clock = next.clock;
    this.phase = next.phase;
    this.shootout = next.shootout.map((kick) => ({ ...kick }));
    this.weather = next.weather;
    Object.assign(this.wind, next.wind);
    this.refName = next.refName;
    this.possession = next.possession;
    this.stats = { home: { ...next.stats.home }, away: { ...next.stats.away } };
    if (next.events && (!this.hasEventSnapshot || next.eventSeq !== this.eventSeq)) {
      this.events = next.events.map((event) => ({ ...event }));
      this.hasEventSnapshot = true;
    }
    this.eventSeq = next.eventSeq;
    this.finished = next.finished;
    Object.assign(this.subsUsed, next.subsUsed);
    if ("ratings" in next) {
      this.ratings = next.ratings.map((rating) => ({ ...rating }));
      this.scorers = next.scorers.map((item) => ({ ...item }));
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
