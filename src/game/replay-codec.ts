import { actionCode, actionFromByte } from "./live-match-buffer";
import type { PlayerAction } from "./animation";
import type { Replay, ReplayCastChange, ReplayFrame, ReplayPlayerMeta } from "./replay";
import type { TeamSetup } from "./sim";
import type { VersionedVisualData } from "./visual-context";
import { validExecutionContract, type MatchExecutionContract } from "./match-execution-contract";
import { validMatchTeam } from "./match-command-validation";

export const REPLAY_FORMAT_V2 = 2;
export const REPLAY_FORMAT_V3 = 3;
export const REPLAY_V3_MIN_REDUCTION = 0.2;
const QUANTIZE = 100;
export type StoredReplayV3 = {
  execution?: MatchExecutionContract;
  version: typeof REPLAY_FORMAT_V3;
  id: string;
  createdAt: number;
  title: string;
  home: TeamSetup;
  away: TeamSetup;
  meta: ReplayPlayerMeta[];
  /** Optional, so that every match stored before it, and by an older version, opens. */
  cast?: ReplayCastChange[];
  score: [number, number];
  frames: {
    timesMs: Uint32Array;
    ball: Int16Array;
    positions: Int16Array;
    actions: Uint8Array;
    score: Uint16Array;
    possession: Uint8Array;
    visual?: (VersionedVisualData | null)[];
  };
};

export type StoredReplayV2 = Replay & { version: typeof REPLAY_FORMAT_V2 };
export type StoredReplay = StoredReplayV2 | StoredReplayV3;

/** Quantize once, then saturate the signed 16-bit replay coordinate. */
export function quantizeReplayComponent(value: number): number {
  // Same integer as Math.round for every recorded centimetre, and one CPU
  // instruction less in a loop that runs two million times per replay.
  const rounded = Math.floor(value * QUANTIZE + 0.5);
  if (rounded < -32_768) return -32_768;
  if (rounded > 32_767) return 32_767;
  return rounded;
}

export function encodeReplay(replay: Replay): StoredReplayV3 {
  const frames = replay.frames;
  const playerCount = replay.meta.length;
  const timesMs = new Uint32Array(frames.length);
  const ball = new Int16Array(frames.length * 3);
  const positions = new Int16Array(frames.length * playerCount * 4);
  const actions = new Uint8Array(frames.length * playerCount);
  const score = new Uint16Array(frames.length * 2);
  const possession = new Uint8Array(frames.length);
  let previousTimeMs = 0;
  const hasVisual = frames.some((frame) => frame.v !== undefined);
  const visual = hasVisual ? frames.map((frame) => frame.v ?? null) : undefined;

  for (let frameIndex = 0; frameIndex < frames.length; frameIndex += 1) {
    const frame = frames[frameIndex]!;
    const actionBase = frameIndex * playerCount;
    const positionBase = actionBase * 4;
    const framePositions = frame.p;
    const frameActions = frame.a;
    const timeMs = Math.max(previousTimeMs, Math.round(frame.t * 1_000));
    timesMs[frameIndex] = timeMs - previousTimeMs;
    previousTimeMs = timeMs;
    for (let axis = 0; axis < 3; axis += 1)
      ball[frameIndex * 3 + axis] = quantizeReplayComponent(frame.b[axis]!);
    score[frameIndex * 2] = Math.max(0, Math.min(65_535, frame.hg));
    score[frameIndex * 2 + 1] = Math.max(0, Math.min(65_535, frame.ag));
    possession[frameIndex] = frame.poss === "away" ? 1 : 0;
    for (let source = 0; source < playerCount * 4; source += 1)
      positions[positionBase + source] = quantizeReplayComponent(framePositions[source] ?? 0);
    for (let playerIndex = 0; playerIndex < playerCount; playerIndex += 1) {
      const action = frameActions[playerIndex];
      if (action) actions[actionBase + playerIndex] = actionCode(action);
    }
  }

  return {
    version: REPLAY_FORMAT_V3,
    ...(replay.execution ? { execution: { ...replay.execution } } : {}),
    id: replay.id,
    createdAt: replay.createdAt,
    title: replay.title,
    home: replay.home,
    away: replay.away,
    meta: replay.meta,
    ...(replay.cast ? { cast: replay.cast } : {}),
    score: replay.score,
    frames: {
      timesMs,
      ball,
      positions,
      actions,
      score,
      possession,
      ...(visual ? { visual } : {}),
    },
  };
}

function decodeV3(raw: StoredReplayV3): Replay {
  // Same loop as main on purpose: the rewrite in 5f070748, which preallocated
  // this list, took twice as long in 20 of 25 CI benchmark runs; this one never did.
  const frames: ReplayFrame[] = [];
  const playerCount = raw.meta.length;
  const { timesMs, ball, positions, actions, score, possession, visual } = raw.frames;
  let timeMs = 0;
  for (let frameIndex = 0; frameIndex < timesMs.length; frameIndex += 1) {
    timeMs += timesMs[frameIndex]!;
    // V3 buffers are length-validated before decoding. Preallocate the exact
    // player arrays and read typed buffers directly: avoid repeated push growth,
    // optional indexed lookups and four helper calls per athlete per frame.
    const p = new Array<number>(playerCount * 4);
    const a = new Array<PlayerAction | null>(playerCount);
    const actionBase = frameIndex * playerCount;
    const positionBase = actionBase * 4;
    for (let playerIndex = 0; playerIndex < playerCount; playerIndex += 1) {
      const target = playerIndex * 4;
      const source = positionBase + target;
      p[target] = positions[source]! / QUANTIZE;
      p[target + 1] = positions[source + 1]! / QUANTIZE;
      p[target + 2] = positions[source + 2]! / QUANTIZE;
      p[target + 3] = positions[source + 3]! / QUANTIZE;
      a[playerIndex] = actionFromByte(actions[actionBase + playerIndex]!);
    }
    const ballBase = frameIndex * 3;
    const scoreBase = frameIndex * 2;
    const t = timeMs / 1_000;
    const b: ReplayFrame["b"] = [
      ball[ballBase]! / QUANTIZE,
      ball[ballBase + 1]! / QUANTIZE,
      ball[ballBase + 2]! / QUANTIZE,
    ];
    const hg = score[scoreBase]!;
    const ag = score[scoreBase + 1]!;
    const poss = possession[frameIndex] === 1 ? "away" : "home";
    const frameVisual = visual?.[frameIndex];
    frames.push(
      frameVisual ? { t, b, p, a, hg, ag, poss, v: frameVisual } : { t, b, p, a, hg, ag, poss },
    );
  }
  return {
    ...(raw.execution ? { execution: { ...raw.execution } } : {}),
    id: raw.id,
    createdAt: raw.createdAt,
    title: raw.title,
    home: raw.home,
    away: raw.away,
    meta: raw.meta,
    ...(raw.cast ? { cast: raw.cast } : {}),
    frames,
    score: raw.score,
  };
}

export function decodeReplay(raw: unknown): Replay {
  if (!raw || typeof raw !== "object") throw new TypeError("replay inválido");
  validateReplayInput(raw);
  const candidate = raw as { version?: unknown };
  if (candidate.version === REPLAY_FORMAT_V3) return decodeV3(raw as StoredReplayV3);
  if (candidate.version === REPLAY_FORMAT_V2) {
    const { version: _version, ...legacy } = raw as Replay & { version: number };
    return legacy;
  }
  return raw as Replay;
}

const MAX_REPLAY_FRAMES = 40_000;
/** Five for each side. */
const MAX_REPLAY_CHANGES = 10;
function validateReplayInput(raw: object): void {
  const replay = raw as Record<string, unknown>;
  const fail = () => {
    throw new TypeError("Replay inválido ou incompatível.");
  };
  const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (
    typeof replay["id"] !== "string" ||
    replay["id"].length > 256 ||
    typeof replay["title"] !== "string" ||
    replay["title"].length > 256 ||
    !finite(replay["createdAt"]) ||
    !validMatchTeam(replay["home"]) ||
    !validMatchTeam(replay["away"]) ||
    !Array.isArray(replay["meta"]) ||
    replay["meta"].length < 1 ||
    replay["meta"].length > 22 ||
    !Array.isArray(replay["score"]) ||
    replay["score"].length !== 2 ||
    !replay["score"].every((v) => Number.isInteger(v) && v >= 0 && v <= 65535) ||
    (replay["execution"] !== undefined && !validExecutionContract(replay["execution"]))
  )
    fail();
  const meta = replay["meta"] as ReplayPlayerMeta[];
  const ids = new Set<string>();
  const checkPlayer = (player: ReplayPlayerMeta | undefined) => {
    if (
      !player ||
      typeof player.id !== "string" ||
      player.id.length > 160 ||
      ids.has(player.id) ||
      typeof player.name !== "string" ||
      player.name.length > 240 ||
      typeof player.pid !== "string" ||
      player.pid.length > 160 ||
      (player.side !== "home" && player.side !== "away") ||
      !Number.isInteger(player.number)
    )
      fail();
    ids.add(player!.id);
  };
  meta.forEach(checkPlayer);
  const cast = replay["cast"];
  if (cast !== undefined) {
    if (!Array.isArray(cast) || cast.length > MAX_REPLAY_CHANGES) fail();
    let from = 0;
    for (const change of cast as (ReplayCastChange | undefined)[]) {
      if (
        !change ||
        !Number.isInteger(change.frame) ||
        change.frame < from ||
        !Number.isInteger(change.index) ||
        change.index < 0 ||
        change.index >= meta.length
      )
        fail();
      from = change!.frame;
      checkPlayer(change!.player);
    }
  }
  if (replay["version"] === 3) {
    const frames = replay["frames"] as StoredReplayV3["frames"] | undefined;
    if (
      !frames ||
      !(frames.timesMs instanceof Uint32Array) ||
      frames.timesMs.length > MAX_REPLAY_FRAMES
    )
      fail();
    const f = frames!;
    const count = f.timesMs.length;
    if (
      !(f.ball instanceof Int16Array) ||
      f.ball.length !== count * 3 ||
      !(f.positions instanceof Int16Array) ||
      f.positions.length !== count * meta.length * 4 ||
      !(f.actions instanceof Uint8Array) ||
      f.actions.length !== count * meta.length ||
      !(f.score instanceof Uint16Array) ||
      f.score.length !== count * 2 ||
      !(f.possession instanceof Uint8Array) ||
      f.possession.length !== count ||
      (f.visual !== undefined && (!Array.isArray(f.visual) || f.visual.length !== count))
    )
      fail();
    return;
  }
  if (replay["version"] !== undefined && replay["version"] !== 2) fail();
  const frames = replay["frames"];
  if (!Array.isArray(frames) || frames.length > MAX_REPLAY_FRAMES) fail();
  let previous = -1;
  for (const frame of frames as ReplayFrame[]) {
    if (
      !frame ||
      !finite(frame.t) ||
      frame.t < previous ||
      !Array.isArray(frame.b) ||
      frame.b.length !== 3 ||
      !frame.b.every(finite) ||
      !Array.isArray(frame.p) ||
      frame.p.length !== meta.length * 4 ||
      !frame.p.every(finite) ||
      !Array.isArray(frame.a) ||
      frame.a.length !== meta.length ||
      !Number.isInteger(frame.hg) ||
      frame.hg < 0 ||
      !Number.isInteger(frame.ag) ||
      frame.ag < 0 ||
      (frame.poss !== "home" && frame.poss !== "away")
    )
      fail();
    previous = frame.t;
  }
}

export function estimateReplayBytes(replay: Replay, stored: StoredReplayV3) {
  const text = new TextEncoder();
  // Replay histories are plain data and may contain tens of thousands of frames.
  // Count their UTF-8 JSON bytes one element at a time rather than allocating a
  // second full-history string and Uint8Array (hundreds of MiB for a long match).
  const jsonBytes = (value: unknown) => text.encode(JSON.stringify(value) ?? "null").byteLength;
  const arrayPayloadBytes = (items: readonly unknown[]) => {
    let bytes = Math.max(0, items.length - 1); // commas; brackets are in the envelope
    for (let i = 0; i < items.length; i++) bytes += jsonBytes(items[i]);
    return bytes;
  };
  const v2Bytes = jsonBytes({ ...replay, frames: [] }) + arrayPayloadBytes(replay.frames);
  const arrays = [
    stored.frames.timesMs,
    stored.frames.ball,
    stored.frames.positions,
    stored.frames.actions,
    stored.frames.score,
    stored.frames.possession,
  ];
  const envelope = {
    version: stored.version,
    id: stored.id,
    createdAt: stored.createdAt,
    title: stored.title,
    home: stored.home,
    away: stored.away,
    meta: stored.meta,
    cast: stored.cast,
    score: stored.score,
    visual: stored.frames.visual === undefined ? undefined : [],
  };
  const v3Bytes =
    arrays.reduce((sum, value) => sum + value.byteLength, 0) +
    jsonBytes(envelope) +
    (stored.frames.visual === undefined ? 0 : arrayPayloadBytes(stored.frames.visual));
  return {
    frameCount: replay.frames.length,
    v2Bytes,
    v3Bytes,
    reductionRatio: v2Bytes ? 1 - v3Bytes / v2Bytes : 0,
  };
}

export function encodeStoredReplay(replay: Replay): StoredReplay {
  const compact = encodeReplay(replay);
  const report = estimateReplayBytes(replay, compact);
  return report.reductionRatio >= REPLAY_V3_MIN_REDUCTION
    ? compact
    : { version: REPLAY_FORMAT_V2, ...replay };
}
