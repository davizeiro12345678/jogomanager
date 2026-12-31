import { broadcastFraming } from "@/game/stadium-visual-calibration";
/** Stateless broadcast shot composition and framing metadata. */
import { standCameraPosition } from "@/game/stand-camera";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { CameraMode } from "@/game/camera-modes";
import type { SimPlayer } from "@/game/sim-contracts";

export type ShotId =
  | "wide"
  | "drone"
  | "skycam"
  | "lowline"
  | "sideline"
  | "duel"
  | "playercam"
  | "tower"
  | "netcam"
  | "stand"
  | "crane"
  | "celebration"
  | "orbit";

export type Framing = {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
};

/** Contexto simples do lance usado para escolher o plano. */
export type ShotContext = {
  bx: number;
  bz: number;
  speed: number;
  height: number;
  attackDir: number; // +1 ataca para +X
  pulse: number;
  nearGoal: number; // 0..1 proximidade da grande área
  holder: SimPlayer | null;
  heading: number;
  focusX: number | null;
  focusZ: number | null;
  /** The touchline a shot was opened from. It stays there while the ball crosses
   * the middle: a lens that changed sides flew over the pitch, showing only grass. */
  side?: 1 | -1;
};

export function framingFor(id: ShotId, c: ShotContext, t: number): Framing {
  const { bx, bz, attackDir, holder, heading } = c;
  switch (id) {
    case "skycam": {
      const sweep = Math.sin(t * 0.21) * 7;
      return {
        px: bx * 0.56 - attackDir * 10,
        py: 64 + Math.sin(t * 0.34) * 2.4,
        pz: bz * 0.34 + sweep,
        lx: bx + attackDir * 4,
        ly: 0.7,
        lz: bz * 0.78,
        fov: 34,
      };
    }
    case "drone":
      return {
        px: bx - attackDir * 26,
        py: 20 + c.height * 0.4,
        pz: bz * 0.6 + 16,
        lx: bx + attackDir * 6,
        ly: 1 + Math.min(3, c.height * 0.5),
        lz: bz * 0.7,
        fov: 46,
      };
    case "crane": {
      const arc = t * 0.18;
      return {
        px: bx - attackDir * 12 + Math.sin(arc) * 4.2,
        py: 11.5 + Math.cos(arc * 1.3) * 1.4,
        pz: bz * 0.5 + 13 + Math.cos(arc) * 2.4,
        lx: bx + attackDir * 2.8,
        ly: 1.05 + Math.min(1.8, c.height * 0.35),
        lz: bz * 0.76,
        fov: 37,
      };
    }
    case "sideline": {
      const side = c.side ?? (bz >= 0 ? 1 : -1);
      return {
        px: bx * 0.88 - attackDir * 2.5,
        py: 3.65,
        // Keep the lens on the pitch side of the dugout and advertising boards.
        pz: side * (FIELD_Z + 3.5),
        lx: bx + attackDir * 3.6,
        ly: 1.15 + Math.min(1.4, c.height * 0.34),
        lz: bz,
        fov: 39,
      };
    }
    case "lowline":
      return {
        px: bx * 0.7,
        py: 3.2,
        // In front of the +4.4m press line, +4.8m dugout and +7m front crowd row.
        pz: FIELD_Z + 4.2,
        lx: bx,
        ly: 1.2 + c.height * 0.4,
        lz: bz,
        fov: 40,
      };
    case "duel":
      return {
        px: bx - attackDir * 9,
        py: 4.4,
        pz: bz + 11,
        lx: bx,
        ly: 1.5 + c.height * 0.5,
        lz: bz,
        fov: 34,
      };
    case "playercam": {
      const focusX = c.focusX ?? holder?.x ?? bx;
      const focusZ = c.focusZ ?? holder?.z ?? bz;
      const forwardX = Math.sin(heading);
      const forwardZ = Math.cos(heading);
      return {
        px: focusX - forwardX * 7.2 + forwardZ * 1.15,
        py: 2.45,
        pz: focusZ - forwardZ * 7.2 - forwardX * 1.15,
        lx: focusX + forwardX * 3.2,
        ly: 1.18 + Math.min(1.2, c.height * 0.3),
        lz: focusZ + forwardZ * 3.2,
        fov: 41,
      };
    }
    case "tower":
      return {
        px: bx * 0.25,
        py: 58,
        pz: FIELD_Z + 28,
        lx: bx * 0.5,
        ly: 0.8,
        lz: bz * 0.5,
        fov: 44,
      };
    case "netcam":
      return {
        px: (FIELD_X + 6) * attackDir,
        py: 6.5,
        pz: bz * 0.35,
        lx: bx,
        ly: 1.4 + c.height * 0.6,
        lz: bz,
        fov: 38,
      };
    case "stand": {
      const side = c.side ?? (bz >= 0 ? 1 : -1);
      const eye = standCameraPosition(FIELD_Z, side);
      return {
        px: bx * 0.58,
        py: eye.y,
        pz: eye.z,
        lx: bx * 0.72,
        ly: 1,
        lz: bz * 0.78,
        fov: 40,
      };
    }
    case "celebration":
      return {
        px: bx + Math.cos(t * 0.5) * 11,
        py: 3.6,
        pz: bz + Math.sin(t * 0.5) * 11,
        lx: bx,
        ly: 1.7,
        lz: bz,
        fov: 33,
      };
    case "orbit": {
      const a = t * 0.35;
      return {
        px: bx + Math.cos(a) * 17,
        py: 7.5,
        pz: bz + Math.sin(a) * 17,
        lx: bx,
        ly: 1.2,
        lz: bz,
        fov: 36,
      };
    }
    case "wide":
    default:
      return broadcastFraming(bx, bz, c.nearGoal, c.height);
  }
}

/**
 * In portrait broadcast shots, a 68m telephoto position looks across the
 * foreground grandstand's roof slab, obscuring the lower part of the pitch.
 * Move only the automatic wide lens inside the nearest roof edge, smoothly
 * across aspect changes. Manual and historic desktop shots stay untouched.
 */
export function avoidBroadcastRoofOcclusion(id: ShotId, framing: Framing, aspect: number): Framing {
  if (id !== "wide" || !Number.isFinite(aspect) || aspect <= 0 || aspect >= 0.85) return framing;
  const amount = Math.min(1, (0.85 - aspect) / 0.25);
  // The innermost roof edge is FIELD_Z + 14.5 even with five low-end rings.
  const clearZ = FIELD_Z + 8;
  // A phone shows a narrower slice of the pitch, so the lens travels with the
  // ball instead of lagging towards the halfway line.
  const follow = framing.lx * 1.1;
  return {
    ...framing,
    px: framing.px + (follow - framing.px) * amount,
    lx: framing.lx + (follow - framing.lx) * amount,
    // Tilt towards the near touchline: the sky above the far roof is wasted
    // height there, and the transport bar already covers the bottom edge.
    ly: framing.ly - 5 * amount,
    pz: framing.pz + (Math.min(clearZ, framing.pz) - framing.pz) * amount,
  };
}

/** The seat in the stand follows the ball. Half a step behind it, a ball by the
 * near touchline left the picture, most of the time on a phone. A wide screen
 * needs less of it and keeps more of the pitch still. */
export function keepBallFromStand(
  id: ShotId,
  framing: Framing,
  { bx, bz }: Pick<ShotContext, "bx" | "bz">,
  aspect: number,
): Framing {
  if (id !== "stand" || !Number.isFinite(aspect) || aspect <= 0) return framing;
  const amount = Math.max(0.7, Math.min(1, (1.6 - aspect) / 0.8));
  const mix = (from: number, to: number) => from + (to - from) * amount;
  return {
    ...framing,
    px: mix(framing.px, bx * 0.94),
    lx: mix(framing.lx, bx),
    lz: mix(framing.lz, bz * 0.9),
  };
}

export interface CameraInteractionFramingInput {
  orbitYaw: number;
  orbitPitch: number;
  zoomScale: number;
  panX: number;
  panZ: number;
  targetX?: number | null;
  targetZ?: number | null;
}

/**
 * Applies transient user orbit, tilt, zoom, pan, or focus-target offsets on
 * top of the base framing. Returns the original framing object untouched when
 * all offsets are at rest so benchmark captures stay bit-identical.
 */
export function applyCameraInteraction(
  framing: Framing,
  interaction: CameraInteractionFramingInput,
): Framing {
  const hasTarget =
    interaction.targetX != null &&
    interaction.targetZ != null &&
    Number.isFinite(interaction.targetX) &&
    Number.isFinite(interaction.targetZ);
  if (
    interaction.orbitYaw === 0 &&
    interaction.orbitPitch === 0 &&
    interaction.zoomScale === 1 &&
    interaction.panX === 0 &&
    interaction.panZ === 0 &&
    !hasTarget
  ) {
    return framing;
  }

  const lx = (hasTarget ? interaction.targetX! : framing.lx) + interaction.panX;
  const ly = framing.ly;
  const lz = (hasTarget ? interaction.targetZ! : framing.lz) + interaction.panZ;

  const ox = framing.px - framing.lx;
  const oy = framing.py - framing.ly;
  const oz = framing.pz - framing.lz;
  const horiz = Math.hypot(ox, oz);
  const baseRadius = Math.max(4, Math.hypot(horiz, oy));
  const baseYaw = Math.atan2(ox, oz);
  const basePitch = Math.asin(Math.max(-0.98, Math.min(0.98, oy / baseRadius)));

  const yaw = baseYaw + interaction.orbitYaw;
  const pitch = Math.max(0.08, Math.min(1.42, basePitch + interaction.orbitPitch));
  const targetRadius = hasTarget ? Math.min(baseRadius, 26) : baseRadius;
  const radius = Math.max(4.2, Math.min(95, targetRadius * interaction.zoomScale));

  const ny = Math.sin(pitch) * radius;
  const flat = Math.cos(pitch) * radius;
  const nx = Math.sin(yaw) * flat;
  const nz = Math.cos(yaw) * flat;

  return {
    px: lx + nx,
    py: Math.max(2.1, ly + ny),
    pz: lz + nz,
    lx,
    ly,
    lz,
    fov: framing.fov,
  };
}

/** Planos manuais: o jogador escolheu um enquadramento fixo, o diretor obedece. */
export const MANUAL_SHOT: Partial<Record<CameraMode, ShotId>> = {
  broadcast: "wide",
  tactical: "tower",
  goal: "netcam",
  fan: "stand",
  rail: "lowline",
  behind: "drone",
  cinematic: "crane",
  player: "playercam",
  sideline: "sideline",
  skycam: "skycam",
};

/** Tempo mínimo em cada plano (s) — impede corte nervoso. */
export const SHOT_MIN_TIME: Record<ShotId, number> = {
  wide: 4.5,
  drone: 3.5,
  skycam: 4,
  lowline: 3,
  sideline: 3.2,
  duel: 2.2,
  playercam: 2.6,
  tower: 5,
  netcam: 2.6,
  stand: 4.2,
  crane: 4.4,
  celebration: 2.4,
  orbit: 2.6,
};
