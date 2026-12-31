/**
 * Reprodução das partidas gravadas. Fica fora de `replay.ts` porque a partida
 * só grava: quem assiste é a página de replays.
 */
import type { PlayerAction } from "./animation";
import type { Replay, ReplayFrame, ReplayPlayerMeta } from "./replay";
import { emptyStats, LIVE_MATCH_CLOCK_SCALE } from "./sim";
import type { MatchStats, Side, SimPlayer, SimView, TeamSetup } from "./sim";
import {
  emptyVersionedVisualData,
  getActionPhase,
  migrateVisualData,
  type ActionContext,
  type VersionedVisualData,
  VISUAL_CONTEXT_VERSION,
} from "./visual-context";

/** Match seconds without a frame that only a skip leaves; at 8x a slow device misses far less. */
const SKIPPED = 300;

/** The frames up to a skip. After it comes only the final whistle, with nothing in between to play. */
function framesSeen(frames: ReplayFrame[]): ReplayFrame[] {
  const gap = frames.findIndex(
    (frame, index) => index > 0 && frame.t - frames[index - 1]!.t > SKIPPED,
  );
  return gap < 0 ? frames : frames.slice(0, gap);
}

/**
 * The minute a recording stops at, when that is before the end of its match: a
 * skip plays the rest out of sight. Null for a match recorded to the end.
 */
export function replayCutAt({ frames, score }: Pick<Replay, "frames" | "score">): number | null {
  const last = framesSeen(frames).at(-1);
  if (!last) return 0;
  const whole = last.t >= 90 * 60 && last.hg === score[0] && last.ag === score[1];
  return whole ? null : Math.floor(last.t / 60);
}

/* ---------------------------------------------------------------- *
 * Reprodução
 * ---------------------------------------------------------------- */

/** Simulação "falsa" que apenas lê os quadros gravados e interpola entre eles. */
export class ReplaySim implements SimView {
  time = 0;
  players: SimPlayer[];
  ball = { x: 0, z: 0, vx: 0, vz: 0, holder: null as string | null, height: 0 };
  possession: Side = "home";
  stats: Record<Side, MatchStats> = {
    home: emptyStats(),
    away: emptyStats(),
  };
  home: TeamSetup;
  away: TeamSetup;
  finished = false;
  speed = 1;

  private i = 0;
  /** How many changes of the cast the players on screen already carry. */
  private changed = 0;
  /** Cache de dados visuais para o frame atual */
  private currentVisualData: VersionedVisualData | null = null;

  private replay: Replay;

  constructor(recording: Replay) {
    const replay = { ...recording, frames: framesSeen(recording.frames) };
    this.replay = replay;
    this.home = replay.home;
    this.away = replay.away;
    this.players = replay.meta.map((m) => makePlayer(m));
    this.apply(0, 0);
  }

  get duration() {
    const f = this.replay.frames;
    return f.length ? f[f.length - 1]!.t : 0;
  }

  minute() {
    return Math.min(90, Math.floor(this.time / 60));
  }

  /**
   * Gera contexto visual a partir dos dados gravados no replay.
   * Para replays antigos (sem dados visuais), retorna dados vazios.
   */
  generateVisualContext(): VersionedVisualData {
    // Se ja temos dados cacheados para o frame atual, retorna eles
    if (this.currentVisualData) {
      return this.currentVisualData;
    }

    // Caso contrario, gera dados vazios (serao atualizados em apply())
    return emptyVersionedVisualData(this.players.length);
  }

  /** Avança o tempo de reprodução. */
  step(dt: number) {
    const dur = this.duration;
    if (dur <= 0) return;
    this.time = Math.min(dur, this.time + dt * this.speed);
    this.finished = this.time >= dur;
    this.sync();
  }

  seek(t: number) {
    this.time = Math.max(0, Math.min(this.duration, t));
    this.finished = this.duration > 0 && this.time >= this.duration;
    this.i = 0;
    this.sync();
  }

  private sync() {
    const f = this.replay.frames;
    while (this.i < f.length - 1 && f[this.i + 1]!.t <= this.time) this.i++;
    while (this.i > 0 && f[this.i]!.t > this.time) this.i--;
    const a = f[this.i];
    const b = f[this.i + 1] ?? a;
    if (!a || !b) return;
    const span = b.t - a.t;
    const k = span > 0 ? Math.max(0, Math.min(1, (this.time - a.t) / span)) : 0;
    this.apply(this.i, k);
  }

  /** Puts on the pitch who was there in that frame, also when going back in time. */
  private callUp(frame: number) {
    const { meta, cast = [] } = this.replay;
    let changed = 0;
    while (changed < cast.length && cast[changed]!.frame <= frame) changed++;
    if (changed === this.changed) return;
    this.changed = changed;
    const line = [...meta];
    for (const { index, player } of cast.slice(0, changed)) line[index] = player;
    this.players = line.map((m, index) => {
      const present = this.players[index];
      return present?.id === m.id ? present : makePlayer(m);
    });
  }

  private apply(index: number, k: number) {
    const f = this.replay.frames;
    const a = f[index];
    if (!a) return;
    this.callUp(index);
    const b = f[Math.min(f.length - 1, index + 1)] ?? a;
    this.ball.x = lerp(a.b[0], b.b[0], k);
    this.ball.z = lerp(a.b[1], b.b[1], k);
    this.ball.height = lerp(a.b[2], b.b[2], k);
    // Metres a second on the pitch, where the match clock runs faster than the ball.
    const perSecond = b.t > a.t ? LIVE_MATCH_CLOCK_SCALE / (b.t - a.t) : 0;
    this.ball.vx = (b.b[0] - a.b[0]) * perSecond;
    this.ball.vz = (b.b[1] - a.b[1]) * perSecond;
    this.possession = a.poss;
    this.stats.home.goals = a.hg;
    this.stats.away.goals = a.ag;

    // Extrair dados visuais do frame (se existirem)
    if (a.v) {
      // Se o frame tem dados visuais, migra para a versao atual e cache
      this.currentVisualData = migrateVisualData(a.v, this.players.length);
    } else {
      // Frame sem dados visuais (replay antigo), cria dados vazios
      this.currentVisualData = emptyVersionedVisualData(this.players.length);
    }
    const nextActionContexts = b.v?.version === VISUAL_CONTEXT_VERSION ? b.v.actionContexts : null;

    for (let n = 0; n < this.players.length; n++) {
      const p = this.players[n]!;
      const o = n * 4;
      p.x = lerp(a.p[o] ?? 0, b.p[o] ?? 0, k);
      p.z = lerp(a.p[o + 1] ?? 0, b.p[o + 1] ?? 0, k);
      p.vx = a.p[o + 2] ?? 0;
      p.vz = a.p[o + 3] ?? 0;
      p.action = a.a[n] ?? null;
      const clock = recordedActionClock(this.currentVisualData.actionContexts[n], p.action);
      if (!clock) {
        p.actionT = p.action ? 0.3 : 0;
        p.actionDur = p.action ? 0.6 : 0;
        continue;
      }
      p.actionDur = clock.actionDur;
      p.actionT = clock.actionT;
      // A rising countdown or a changed duration is a new action even if
      // both samples name the same clip. Jump to it at its recorded frame.
      if (k > 0 && b.a[n] === p.action) {
        const next = recordedActionClock(nextActionContexts?.[n], p.action);
        if (next && next.actionDur === clock.actionDur && next.actionT < clock.actionT) {
          p.actionT = lerp(clock.actionT, next.actionT, k);
          this.currentVisualData.actionContexts[n] = {
            ...clock,
            actionT: p.actionT,
            phase: getActionPhase(1 - p.actionT / p.actionDur),
          };
        }
      }
    }
  }
}

function recordedActionClock(
  context: ActionContext | null | undefined,
  action: PlayerAction | null,
) {
  if (
    !action ||
    context?.action !== action ||
    !Number.isFinite(context.actionDur) ||
    context.actionDur <= 0 ||
    !Number.isFinite(context.actionT) ||
    context.actionT < 0 ||
    context.actionT > context.actionDur
  )
    return null;
  return context;
}

function lerp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}

function makePlayer(m: ReplayPlayerMeta): SimPlayer {
  return {
    id: m.id,
    side: m.side,
    name: m.name,
    number: m.number,
    pos: m.pos,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    slotX: 0,
    slotZ: 0,
    pace: 70,
    shooting: 70,
    passing: 70,
    defending: 70,
    physical: 70,
    stamina: 100,
    action: null,
    actionT: 0,
    actionDur: 0,
    pid: m.pid,
    goals: 0,
    assists: 0,
    shots: 0,
    passes: 0,
    tackles: 0,
    saves: 0,
    onSince: 0,
    minutes: 0,
    yellows: 0,
    sentOff: false,
    injuryWeeks: 0,
    interceptions: 0,
    offsides: 0,
    foulsWon: 0,
    pensScored: 0,
    pensMissed: 0,
    xg: 0,
  };
}

/* ---------------------------------------------------------------- *
 * Exportação de vídeo
 * ---------------------------------------------------------------- */

export function canExportVideo() {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof HTMLCanvasElement.prototype.captureStream === "function"
  );
}

/** Grava o que está sendo desenhado no canvas e devolve um vídeo WebM, ou MP4 onde só ele existe. */
export function recordCanvas(canvas: HTMLCanvasElement, fps = 30) {
  const stream = canvas.captureStream(fps);
  const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"].find(
    (m) => MediaRecorder.isTypeSupported(m),
  );
  const rec = new MediaRecorder(
    stream,
    mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000 } : undefined,
  );
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  // The browser can end the recording by itself, long before anyone asks for the file.
  const file = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: rec.mimeType || mime || "video/webm" }));
  });
  rec.start(250);
  return {
    stop: () => {
      if (rec.state !== "inactive") rec.stop();
      return file;
    },
  };
}
