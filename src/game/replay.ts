/**
 * Gravação e reprodução de partidas.
 *
 * Durante a partida amostramos o estado (bola + jogadores) a ~4 Hz. O arquivo
 * resultante é pequeno o suficiente para caber no aparelho e permite rever o
 * jogo em 3D depois, além de exportar um vídeo.
 */
import { del, get, set } from "idb-keyval";
import { decodeReplay, encodeReplay, REPLAY_FORMAT_V3 } from "./replay-codec";
import { isSandboxSlot, slotKey } from "@/lib/career-slot";
import { reportSilent } from "@/lib/silent-errors";

import type { PlayerAction } from "./animation";
import type { Side, SimPlayer, SimView, TeamSetup } from "./sim";
import type { MatchExecutionContract } from "./match-execution-contract";
import type { VersionedVisualData } from "./visual-context";

export { canExportVideo, recordCanvas, replayCutAt, ReplaySim } from "./replay-player";

const KEY = "manager3d.replays.v3";
const LEGACY_KEY = "manager3d.replays.v2";
const MAX_REPLAYS = 20;
/** amostras por segundo de jogo simulado */
const HZ = 4;

export interface ReplayPlayerMeta {
  id: string;
  side: Side;
  name: string;
  number: number;
  pos: string;
  pid: string;
}

/** Someone came on: from this frame, that place of the cast is his. */
export interface ReplayCastChange {
  frame: number;
  index: number;
  player: ReplayPlayerMeta;
}

export interface ReplayFrame {
  /** tempo de jogo em segundos */
  t: number;
  /** bola: x, z, altura */
  b: [number, number, number];
  /** por jogador: x, z, vx, vz */
  p: number[];
  /** ação em curso por jogador (null = nenhuma) */
  a: (PlayerAction | null)[];
  hg: number;
  ag: number;
  poss: Side;
  /** dados visuais versionados (v2+) - null para replays antigos */
  v?: VersionedVisualData;
}

/**
 * Optional capability: sims that can also emit the versioned visual context.
 * `SimView` does not require it, so the recorder feature-detects the method.
 */
interface VisualContextSource {
  generateVisualContext: () => VersionedVisualData;
}

export interface Replay {
  /** Absent on existing saves. Playback preserves recorded frames. */
  execution?: MatchExecutionContract;
  id: string;
  createdAt: number;
  title: string;
  home: TeamSetup;
  away: TeamSetup;
  meta: ReplayPlayerMeta[];
  /** Absent on matches without substitutions and on those stored before it existed. */
  cast?: ReplayCastChange[];
  frames: ReplayFrame[];
  score: [number, number];
}

/* ---------------------------------------------------------------- *
 * Gravação
 * ---------------------------------------------------------------- */

export class ReplayRecorder {
  private frames: ReplayFrame[] = [];
  private meta: ReplayPlayerMeta[] = [];
  private cast: ReplayCastChange[] = [];
  /** Who holds each place now, to notice who came on. */
  private onPitch: string[] = [];
  private nextAt = 0;

  constructor(private sim: SimView) {}

  /** The live view has no players until its first snapshot arrives. */
  private nameThePlayers() {
    this.meta = this.sim.players.map(metaOf);
    this.onPitch = this.meta.map(({ id }) => id);
  }

  /** Chamar a cada quadro; grava só quando passa o intervalo de amostragem. */
  sample() {
    const sim = this.sim;
    if (!this.meta.length) this.nameThePlayers();
    if (!this.meta.length || sim.time < this.nextAt) return;
    this.nextAt = sim.time + 1 / HZ;
    const p: number[] = [];
    const a: (PlayerAction | null)[] = [];
    for (const [index, pl] of sim.players.entries()) {
      p.push(round(pl.x), round(pl.z), round(pl.vx), round(pl.vz));
      a.push(pl.action);
      if (this.onPitch[index] !== pl.id) {
        this.onPitch[index] = pl.id;
        this.cast.push({ frame: this.frames.length, index, player: metaOf(pl) });
      }
    }

    // Gera dados visuais se o sim tiver o metodo
    let visualData: VersionedVisualData | undefined;
    const visualSource = sim as Partial<VisualContextSource>;
    if (typeof visualSource.generateVisualContext === "function") {
      visualData = visualSource.generateVisualContext();
    }

    this.frames.push({
      t: sim.time,
      b: [round(sim.ball.x), round(sim.ball.z), round(sim.ball.height)],
      p,
      a,
      hg: sim.stats.home.goals,
      ag: sim.stats.away.goals,
      poss: sim.possession,
      ...(visualData && { v: visualData }),
    });
  }

  build(title: string): Replay {
    const sim = this.sim;
    const contractSource = sim as SimView & {
      executionContract?: () => MatchExecutionContract | undefined;
    };
    const execution = contractSource.executionContract?.();
    return {
      ...(execution ? { execution } : {}),
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      title,
      home: sim.home,
      away: sim.away,
      meta: this.meta,
      ...(this.cast.length ? { cast: this.cast } : {}),
      frames: this.frames,
      score: [sim.stats.home.goals, sim.stats.away.goals],
    };
  }
}

function metaOf({ id, side, name, number, pos, pid }: SimPlayer): ReplayPlayerMeta {
  return { id, side, name, number, pos, pid };
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

/* ---------------------------------------------------------------- *
 * Armazenamento
 * ---------------------------------------------------------------- */

function reportStorage(error: unknown, phase: "read" | "decode" | "write" | "delete") {
  reportSilent("replay.storage", error, {
    classification: "degradation",
    feature: "replay",
    phase,
    dedupeKey: `replay-${phase}`,
  });
}

/**
 * The gallery as the device keeps it, still packed. It rejects when it cannot
 * be read: an unreadable gallery taken for an empty one would be written over.
 */
async function storedReplays(): Promise<unknown[]> {
  const modern = await get<unknown>(slotKey(KEY));
  const stored = Array.isArray(modern) || isSandboxSlot() ? modern : await get<unknown>(LEGACY_KEY);
  return Array.isArray(stored) ? stored : [];
}

const entry = (value: unknown) =>
  (value ?? {}) as { id?: unknown; version?: unknown; meta?: { length?: number } };

/** Entries of the current format stay packed: opening twenty matches to save one is slow. */
function packed(stored: unknown[]): unknown[] {
  return stored.flatMap((value) => {
    // Matches of the career used to be stored without players, and cannot be opened.
    if (entry(value).version === REPLAY_FORMAT_V3) return entry(value).meta?.length ? [value] : [];
    try {
      return [encodeReplay(decodeReplay(value))];
    } catch (error) {
      reportStorage(error, "decode");
      return [];
    }
  });
}

/** Rejects when the device does not let the gallery be read. */
export async function listReplays(): Promise<Replay[]> {
  if (typeof window === "undefined") return [];
  const stored = await storedReplays().catch((error: unknown) => {
    reportStorage(error, "read");
    throw error;
  });
  return stored.flatMap((value) => {
    try {
      return [decodeReplay(value)];
    } catch (error) {
      reportStorage(error, "decode");
      return [];
    }
  });
}

/** Never rejects: without room for the replay the match goes on as normal. */
export async function saveReplay(replay: Replay) {
  if (typeof window === "undefined" || !replay.meta.length) return;
  try {
    const earlier = packed(await storedReplays());
    await set(slotKey(KEY), [encodeReplay(replay), ...earlier].slice(0, MAX_REPLAYS));
  } catch (error) {
    reportStorage(error, "write");
  }
}

/** The matches kept by free play leave with it; the normal gallery is never touched. */
export async function eraseSandboxReplays() {
  // Written out: whatever tab asks, the normal gallery cannot be the one deleted.
  await del(`${KEY}.sandbox`);
}

/** Rejects when the replay is still on the device, so the page can say so. */
export async function deleteReplay(id: string) {
  if (typeof window === "undefined") return;
  try {
    await set(
      slotKey(KEY),
      packed(await storedReplays()).filter((value) => entry(value).id !== id),
    );
  } catch (error) {
    reportStorage(error, "delete");
    throw error;
  }
}
