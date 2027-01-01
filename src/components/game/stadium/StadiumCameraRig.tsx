import { broadcastInterest, ShotHold } from "@/game/broadcast-interest";
import {
  expireCameraInteraction,
  getCameraInteraction,
  hasActivePitchPeek,
  hasActivePlayerFocus,
  cameraInteractionHoldsShot,
  isCameraInteractionUntouched,
  nudgeCameraOrbit,
  nudgeCameraZoom,
  resetCameraInteraction,
  subscribeCameraInteraction,
} from "@/game/camera-interaction";
import { useFrame, useThree } from "@react-three/fiber";
import { easing } from "maath";
import type React from "react";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  applyCameraInteraction,
  framingFor,
  avoidBroadcastRoofOcclusion,
  keepBallFromStand,
  MANUAL_SHOT,
  SHOT_MIN_TIME,
  type ShotContext,
  type ShotId,
} from "./StadiumCameraFraming";
import { advanceDirectorEntryCut, advanceRestartCameraCut } from "./restart-camera-cut";
import { presentationBall } from "./stadium-ball";
import { type CameraMode } from "@/game/camera-modes";
import { goalChoreographyCue, type GoalFocusRef } from "@/game/goal-choreography";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X } from "@/game/sim-rules";

/** Below this aspect the lens stops widening: on a phone it would only add sky
 * and stands while the athletes shrink to a few pixels. */
const NARROWEST_FOV_ASPECT = 0.8;

function shotFov(fov: number, aspect: number) {
  return aspect < 1.4
    ? THREE.MathUtils.radToDeg(
        2 *
          Math.atan(
            (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * 1.4) /
              Math.max(NARROWEST_FOV_ASPECT, aspect),
          ),
      )
    : fov;
}

function resetDirectorShot(
  s: { shot: ShotId; prev: ShotId; since: number; cut: number },
  hold: React.MutableRefObject<ShotHold<ShotId>>,
) {
  hold.current = new ShotHold("wide");
  s.shot = s.prev = "wide";
  s.since = s.cut = 0;
}

function dampValue(current: number, target: number, dt: number, speed = 12): number {
  const diff = target - current;
  if (Math.abs(diff) < 1e-4) return target;
  return current + diff * (1 - Math.exp(-dt * speed));
}

export function Rig({
  sim,
  mode,
  goalPulse,
  goalFocus,
}: {
  sim: SimView;
  mode: CameraMode;
  goalPulse: React.MutableRefObject<number>;
  goalFocus: GoalFocusRef;
}) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const smoothLook = useMemo(() => new THREE.Vector3(0, 0.8, 0), []);
  const cameraSpace = useMemo(() => new THREE.Vector3(), []);
  const inverseOrientation = useMemo(() => new THREE.Quaternion(), []);
  const anchor = useMemo(() => new THREE.Vector2(), []); // bola com zona morta
  const protectRelease = useRef(0);
  const hold = useRef(new ShotHold<ShotId>("wide"));
  const state = useRef({
    shot: "wide" as ShotId,
    since: 0,
    prev: "wide" as ShotId,
    side: 1 as 1 | -1,
    cut: 0,
    restartSignal: sim.restartCameraCut ?? 0,
    restartHold: 0,
    previousMode: mode,
    nudgeRevision: getCameraInteraction().revision,
    sinceNudge: Number.POSITIVE_INFINITY,
  });
  const smoothInteraction = useRef({
    orbitYaw: 0,
    orbitPitch: 0,
    zoomScale: 1,
    panX: 0,
    panZ: 0,
    hadTarget: false,
    settling: false,
  });

  // Wake demand-mode canvases (paused === true) whenever user interaction updates the store.
  useEffect(() => {
    return subscribeCameraInteraction(() => {
      invalidate?.();
    });
  }, [invalidate]);

  // Passive canvas listeners for pointer drag orbit, wheel zoom, double-click reset, and keys.
  useEffect(() => {
    const dom = gl?.domElement;
    if (!dom) return;

    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      activePointerId = event.pointerId;
      lastX = event.clientX;
      lastY = event.clientY;
      try {
        dom.setPointerCapture?.(event.pointerId);
      } catch {
        /* ignore */
      }
    };

    const clearPointer = () => {
      activePointerId = null;
    };

    const onPointerMove = (event: PointerEvent) => {
      if (activePointerId !== event.pointerId) return;
      if (event.pointerType === "mouse" && (event.buttons & 1) === 0) {
        activePointerId = null;
        return;
      }
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      if (dx === 0 && dy === 0) return;
      nudgeCameraOrbit(-dx * 0.0055, dy * 0.0042);
    };

    const endPointer = (event: PointerEvent) => {
      if (activePointerId === event.pointerId) {
        activePointerId = null;
        try {
          dom.releasePointerCapture?.(event.pointerId);
        } catch {
          /* ignore */
        }
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      nudgeCameraZoom(Math.sign(event.deltaY) * 0.08);
    };

    const onDoubleClick = () => {
      resetCameraInteraction();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, select, textarea, button, a, [role='dialog'], [contenteditable='true']",
        )
      ) {
        return;
      }
      switch (event.key) {
        case "ArrowLeft":
          nudgeCameraOrbit(0.12, 0);
          break;
        case "ArrowRight":
          nudgeCameraOrbit(-0.12, 0);
          break;
        case "ArrowUp":
          nudgeCameraOrbit(0, 0.08);
          break;
        case "ArrowDown":
          nudgeCameraOrbit(0, -0.08);
          break;
        case "+":
        case "=":
          nudgeCameraZoom(-0.1);
          break;
        case "-":
          nudgeCameraZoom(0.1);
          break;
        case "0":
          resetCameraInteraction();
          break;
      }
    };

    dom.addEventListener("pointerdown", onPointerDown, { passive: true });
    dom.addEventListener("pointermove", onPointerMove, { passive: true });
    dom.addEventListener("pointerup", endPointer, { passive: true });
    dom.addEventListener("pointercancel", endPointer, { passive: true });
    dom.addEventListener("wheel", onWheel, { passive: true });
    dom.addEventListener("dblclick", onDoubleClick, { passive: true });
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", onKeyDown, { passive: true });
      window.addEventListener("pointerup", endPointer, { passive: true });
      window.addEventListener("blur", clearPointer);
    }

    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", endPointer);
      dom.removeEventListener("pointercancel", endPointer);
      dom.removeEventListener("wheel", onWheel);
      dom.removeEventListener("dblclick", onDoubleClick);
      if (typeof window !== "undefined") {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("pointerup", endPointer);
        window.removeEventListener("blur", clearPointer);
      }
    };
  }, [gl]);

  useFrame(({ camera, clock }, dtRaw) => {
    const dt = Math.min(0.05, dtRaw); // trava picos de frame para não dar solavanco
    const s = state.current;
    s.since += dt;
    s.cut = Math.max(0, s.cut - dt);

    const now = Date.now();
    expireCameraInteraction(now);
    const interaction = getCameraInteraction();
    const focusedPlayer = hasActivePlayerFocus(interaction, now)
      ? (sim.players.find((player) => player.id === interaction.focusPlayerId) ?? null)
      : null;
    const targetX = focusedPlayer
      ? focusedPlayer.x
      : hasActivePitchPeek(interaction, now)
        ? interaction.peekX
        : null;
    const targetZ = focusedPlayer
      ? focusedPlayer.z
      : hasActivePitchPeek(interaction, now)
        ? interaction.peekZ
        : null;
    const hasCustomTarget = targetX !== null && targetZ !== null;
    if (interaction.revision !== s.nudgeRevision) {
      s.nudgeRevision = interaction.revision;
      s.sinceNudge = 0;
    } else s.sinceNudge += dt;
    const interactionUntouched = isCameraInteractionUntouched(interaction, now);
    const viewerHoldsShot = cameraInteractionHoldsShot(interaction, s.sinceNudge, now);

    const visualBall = presentationBall(sim);
    const pulse = goalPulse.current;
    const hardRestartCut = advanceRestartCameraCut(s, sim.restartCameraCut ?? 0, mode, pulse, dt);
    const directorEntry = advanceDirectorEntryCut(s, mode, pulse);
    const directorLiveCut =
      directorEntry || (mode === "director" && s.shot === "celebration" && pulse <= 0.05);
    const hardCut = hardRestartCut || directorLiveCut;
    // Don't inherit a close-up once the player or the goal sequence hands
    // control back to the automatic camera.
    if (directorLiveCut) resetDirectorShot(s, hold);
    const focus = pulse > 0.05 ? goalFocus.current : null;
    const goalHero = focus
      ? (sim.players.find((player) => player.id === focus.scorerId) ?? null)
      : null;
    const goalCue = goalChoreographyCue(pulse, focus, s.prev);
    const speed = Math.hypot(visualBall.vx, visualBall.vz);
    const interest = broadcastInterest(sim);
    const lead = interest.lead / 0.18;
    const rawX = focus?.x ?? visualBall.x + visualBall.vx * 0.18 * lead;
    const rawZ = focus?.z ?? visualBall.z + visualBall.vz * 0.18 * lead;
    // zona morta: só move o alvo quando a bola sai de um raio pequeno
    const dead = 0.9;
    const dx = rawX - anchor.x;
    const dz = rawZ - anchor.y;
    const dist = Math.hypot(dx, dz);
    if (hardCut) anchor.set(visualBall.x, visualBall.z);
    else if (dist > dead) {
      const k = (dist - dead) / dist;
      anchor.x += dx * k;
      anchor.y += dz * k;
    }

    const attackDir = focus ? (focus.side === "home" ? 1 : -1) : sim.possession === "home" ? 1 : -1;
    const nearGoal = Math.min(
      1,
      Math.max(0, (Math.abs(anchor.x) - FIELD_X * 0.45) / (FIELD_X * 0.55)),
    );
    const holder = goalHero ?? sim.players.find((player) => player.id === sim.ball.holder) ?? null;
    const holderSpeed = holder ? Math.hypot(holder.vx, holder.vz) : 0;
    const heading =
      holder && holderSpeed > 0.3
        ? Math.atan2(holder.vx, holder.vz)
        : Math.atan2(visualBall.vx || attackDir, visualBall.vz || 0);
    const ctx: ShotContext = {
      bx: anchor.x,
      bz: anchor.y,
      speed,
      height: visualBall.height,
      attackDir,
      pulse,
      nearGoal,
      holder,
      heading,
      focusX: focus?.x ?? null,
      focusZ: focus?.z ?? null,
    };

    const manual = mode !== "broadcast" ? MANUAL_SHOT[mode] : undefined;
    const finishingLock =
      pulse <= 0.5 &&
      (/^(shoot|shot|header|volley)/.test(holder?.action ?? "") ||
        (interest.danger > 0.72 && ctx.nearGoal > 0.55));
    // O modo broadcast escolhe planos com intenção editorial. Cada condição
    // tem uma composição própria; o ShotHold impede cortes frenéticos quando a
    // bola cruza o meio-campo ou o simulador oscila entre dois limiares.
    let want: ShotId;
    if (directorLiveCut || s.restartHold > 0) {
      want = "wide";
    } else if (manual) {
      want = manual;
    } else if (pulse <= 0.5 && (viewerHoldsShot || finishingLock)) {
      // A goal always gets its own shot, even right after a zoom.
      want = s.shot;
    } else if (mode === "director") {
      // Diretor cinematográfico: alterna planos com uma lógica editorial
      // determinística. A ordem evita câmera de jogador em bola aérea e mantém
      // os cortes interessantes sem perder a leitura tática da jogada.
      if (pulse > 0.5) {
        want = goalCue.cameraHint;
      } else if (interest.danger > 0.78 && speed > 11) {
        want = "netcam";
      } else if (ctx.height > 4.2 || interest.counter || speed > 17) {
        want = "skycam";
      } else if (interest.nearby >= 3 && speed < 6.2) {
        want = "playercam";
      } else if (ctx.nearGoal > 0.46) {
        want = "sideline";
      } else if (s.since > 10) {
        want = s.shot === "crane" ? "orbit" : s.shot === "orbit" ? "sideline" : "crane";
      } else {
        want = "crane";
      }
    } else if (pulse > 0.5) {
      want = goalCue.cameraHint;
    } else if (interest.counter) {
      want = s.shot === "drone" ? "lowline" : "drone";
    } else if (ctx.height > 4.2) {
      want = "drone";
    } else if (interest.danger > 0.78 && speed > 12) {
      want = "netcam";
    } else if (interest.nearby >= 3 && interest.danger > 0.35 && speed < 5.5) {
      want = "duel";
    } else if (speed > 17) {
      want = s.shot === "drone" ? "lowline" : "drone";
    } else if (ctx.nearGoal > 0.48) {
      want = "lowline";
    } else if (interest.nearby >= 2 && ctx.nearGoal > 0.32 && speed < 2.5) {
      want = "duel";
    } else if (s.since > 12 && s.shot === "wide") {
      want = "tower";
    } else {
      want = "wide";
    }
    const goalCut = !manual && pulse > 0.88;
    // Preserve the axis through the release. Manual, goal and restart cuts win.
    if (mode !== "director" || manual || goalCut || hardCut || s.restartHold > 0)
      protectRelease.current = 0;
    else {
      protectRelease.current = Math.max(0, protectRelease.current - dt);
      for (const p of sim.players) {
        if (
          p.actionT > 0 &&
          (p.action === "pass" ||
            p.action === "shotPlaced" ||
            p.action === "penalty" ||
            p.action?.startsWith("shot"))
        ) {
          protectRelease.current = 0.18;
          break;
        }
      }
      if (protectRelease.current > 0) want = s.shot;
    }
    const selected = hold.current.update(
      want,
      dt,
      SHOT_MIN_TIME[s.shot],
      Boolean(manual) || goalCut || s.restartHold > 0,
    );
    if (selected !== s.shot) {
      s.prev = s.shot;
      s.shot = selected;
      s.since = 0;
      s.cut = 0.45;
      s.side = anchor.y >= 0 ? 1 : -1;
    }
    ctx.side = s.side;
    const shot = framingFor(s.shot, ctx, clock.elapsedTime);
    const aspect = (camera as THREE.PerspectiveCamera).aspect;
    const baseFraming = keepBallFromStand(
      s.shot,
      avoidBroadcastRoofOcclusion(s.shot, shot, aspect),
      ctx,
      aspect,
    );

    const si = smoothInteraction.current;
    const atRest =
      interactionUntouched &&
      si.orbitYaw === 0 &&
      si.orbitPitch === 0 &&
      si.zoomScale === 1 &&
      si.panX === 0 &&
      si.panZ === 0 &&
      !si.hadTarget;

    let f = baseFraming;
    if (!atRest) {
      si.settling = true;
      si.orbitYaw = dampValue(si.orbitYaw, interaction.orbitYaw, dt);
      si.orbitPitch = dampValue(si.orbitPitch, interaction.orbitPitch, dt);
      si.zoomScale = dampValue(si.zoomScale, interaction.zoomScale, dt);
      si.panX = dampValue(si.panX, interaction.panX, dt);
      si.panZ = dampValue(si.panZ, interaction.panZ, dt);
      si.hadTarget = hasCustomTarget;
      f = applyCameraInteraction(baseFraming, {
        orbitYaw: si.orbitYaw,
        orbitPitch: si.orbitPitch,
        zoomScale: si.zoomScale,
        panX: si.panX,
        panZ: si.panZ,
        targetX,
        targetZ,
      });
      if (
        si.orbitYaw !== interaction.orbitYaw ||
        si.orbitPitch !== interaction.orbitPitch ||
        si.zoomScale !== interaction.zoomScale ||
        si.panX !== interaction.panX ||
        si.panZ !== interaction.panZ
      ) {
        invalidate?.();
      }
    }

    pos.set(f.px, f.py, f.pz);
    // Nenhum modo manual coloca a lente abaixo do gramado, mesmo após o shake.
    pos.y = Math.max(2.1, pos.y);
    look.set(f.lx, f.ly, f.lz);

    // tremor discreto só em comemoração/perigo, com amplitude limitada
    if (pulse > 0.05) {
      const amp = Math.min(0.45, pulse * 0.5);
      pos.x += Math.sin(clock.elapsedTime * 19) * amp;
      pos.y += Math.cos(clock.elapsedTime * 15) * amp * 0.5;
    }

    // amortecimento por tempo real + limite de velocidade linear
    const closeShot = s.shot === "duel" || s.shot === "playercam" || s.shot === "celebration";
    const base = s.cut > 0 ? 0.18 : closeShot ? 0.3 : s.shot === "skycam" ? 0.7 : 0.55;
    // A true broadcast edit never flies through the obsolete player layout.
    if (hardCut) {
      camera.position.copy(pos);
      smoothLook.copy(look);
      si.settling = false;
    } else {
      easing.damp3(camera.position, pos, base, dt);
      easing.damp3(smoothLook, look, s.cut > 0 ? 0.16 : 0.3, dt);
      if (si.settling) {
        if (
          camera.position.distanceToSquared(pos) > 1e-4 ||
          smoothLook.distanceToSquared(look) > 1e-4
        ) {
          invalidate?.();
        } else if (atRest) {
          si.settling = false;
        }
      }
    }
    camera.lookAt(smoothLook);

    const cam = camera as THREE.PerspectiveCamera;
    if (cam.isPerspectiveCamera) {
      const wantFov = shotFov(f.fov - pulse * 2, cam.aspect);
      if (Math.abs(cam.fov - wantFov) > 0.01) {
        cam.fov = hardCut ? wantFov : cam.fov + (wantFov - cam.fov) * (1 - Math.exp(-dt * 3.2));
        cam.updateProjectionMatrix();
      }
      if (mode === "director" && pulse <= 0.05 && interactionUntouched) {
        // At 8×, a clearance or authoritative ball update can outrun the
        // editorial spring. Keep manual views and active goal coverage intact.
        cameraSpace
          .set(visualBall.x, Math.max(0.12, visualBall.height), visualBall.z)
          .sub(cam.position)
          .applyQuaternion(inverseOrientation.copy(cam.quaternion).invert());
        const depth = -cameraSpace.z;
        cameraSpace.applyMatrix4(cam.projectionMatrix);
        if (depth <= cam.near || Math.abs(cameraSpace.x) > 1 || Math.abs(cameraSpace.y) > 1) {
          resetDirectorShot(s, hold);
          anchor.set(visualBall.x, visualBall.z);
          const safe = avoidBroadcastRoofOcclusion(
            "wide",
            framingFor("wide", { ...ctx, bx: visualBall.x, bz: visualBall.z }, clock.elapsedTime),
            cam.aspect,
          );
          cam.position.set(safe.px, safe.py, safe.pz);
          cam.lookAt(smoothLook.set(visualBall.x, Math.max(0.12, visualBall.height), visualBall.z));
          cam.fov = shotFov(safe.fov, cam.aspect);
          cam.updateProjectionMatrix();
        }
      }
    }
  });
  return null;
}
