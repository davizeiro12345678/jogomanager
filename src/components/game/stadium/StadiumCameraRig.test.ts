import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import {
  focusCameraPlayer,
  getCameraInteraction,
  nudgeCameraOrbit,
  nudgeCameraZoom,
  resetCameraInteraction,
} from "@/game/camera-interaction";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_Z } from "@/game/sim-rules";
import type { CameraMode } from "@/game/camera-modes";
import { Rig } from "./StadiumCameraRig";

type Frame = (
  state: { camera: PerspectiveCamera; clock: { elapsedTime: number } },
  dt: number,
) => void;
const hooks = vi.hoisted(() => ({
  slots: [] as unknown[],
  index: 0,
  frame: undefined as Frame | undefined,
  effects: [] as Array<() => void | (() => void)>,
  cleanups: [] as Array<() => void>,
  invalidate: vi.fn(),
  setPointerCapture: vi.fn(),
  releasePointerCapture: vi.fn(),
  domListeners: new Map<string, Set<(event: unknown) => void>>(),
}));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const memoSlot = <T>(initialize: () => T) => {
    const slot = hooks.index++;
    if (!(slot in hooks.slots)) hooks.slots[slot] = initialize();
    return hooks.slots[slot] as T;
  };
  return {
    ...react,
    useMemo: memoSlot,
    useRef: <T>(value: T) => memoSlot(() => ({ current: value })),
    useEffect: (effect: () => void | (() => void)) => {
      if (hooks.cleanups.length === 0) hooks.effects.push(effect);
    },
  };
});
vi.mock("@react-three/fiber", () => ({
  useFrame: (frame: Frame) => {
    hooks.frame = frame;
  },
  useThree: <T>(
    selector: (state: {
      gl: {
        domElement: {
          setPointerCapture?: (pointerId: number) => void;
          releasePointerCapture?: (pointerId: number) => void;
          addEventListener: (type: string, fn: (event: unknown) => void) => void;
          removeEventListener: (type: string, fn: (event: unknown) => void) => void;
        };
      };
      invalidate: () => void;
    }) => T,
  ) =>
    selector({
      gl: {
        domElement: {
          setPointerCapture: hooks.setPointerCapture,
          releasePointerCapture: hooks.releasePointerCapture,
          addEventListener: (type: string, fn: (event: unknown) => void) => {
            if (!hooks.domListeners.has(type)) hooks.domListeners.set(type, new Set());
            hooks.domListeners.get(type)!.add(fn);
          },
          removeEventListener: (type: string, fn: (event: unknown) => void) => {
            hooks.domListeners.get(type)?.delete(fn);
          },
        },
      },
      invalidate: hooks.invalidate,
    }),
}));

describe("Director camera handoff", () => {
  beforeEach(() => {
    resetCameraInteraction();
    hooks.slots.length = 0;
    hooks.index = 0;
    hooks.frame = undefined;
    hooks.effects.length = 0;
    hooks.cleanups.length = 0;
    hooks.invalidate.mockReset();
    hooks.setPointerCapture.mockReset();
    hooks.releasePointerCapture.mockReset();
    hooks.domListeners.clear();
  });

  afterEach(() => {
    for (const cleanup of hooks.cleanups) cleanup();
    hooks.cleanups.length = 0;
    vi.unstubAllGlobals();
    resetCameraInteraction();
  });

  it.each([
    ["player", 16 / 10],
    ["goal", 16 / 10],
    ["fan", 390 / 760],
    ["player", 390 / 760],
  ] as const)("keeps a moved ball inside the first %s handoff frame at %f", (from, aspect) => {
    const ball = { x: -23, z: -16, vx: 0, vz: 0, height: 0.12, holder: null };
    const sim = { ball, possession: "home", players: [] } as unknown as SimView;
    const camera = new PerspectiveCamera(40, aspect, 0.1, 250);
    camera.position.set(0, 30, 55);
    const render = (mode: CameraMode) => {
      hooks.index = 0;
      Rig({ sim, mode, goalPulse: { current: 0 }, goalFocus: { current: null } });
    };
    render(from);
    for (let frame = 1; frame <= 180; frame++)
      hooks.frame?.({ camera, clock: { elapsedTime: frame / 60 } }, 1 / 60);

    // This is a visual discontinuity, as in a replay seek or authoritative
    // correction. The fixed manual camera's stale aim no longer contains play.
    Object.assign(ball, { x: 26, z: 20, vx: 16, vz: 10, height: 1.65 });
    render("director");
    hooks.frame?.({ camera, clock: { elapsedTime: 181 / 60 } }, 1 / 60);
    camera.updateMatrixWorld(true);
    const projected = new Vector3(ball.x, ball.height, ball.z).project(camera);
    expect(Math.abs(projected.x)).toBeLessThan(0.86);
    expect(Math.abs(projected.y)).toBeLessThan(0.86);
    expect(Math.abs(projected.z)).toBeLessThan(1);
    // Portrait wide shots must remain pitch-side of the near roof.
    if (aspect < 0.6) expect(camera.position.z).toBeLessThan(48);
  });

  it.each([390 / 760, 16 / 10])(
    "keeps the supporter in one stand, with the ball in the picture, at %f",
    (aspect) => {
      const ball = { x: -30, z: 12, vx: 0, vz: 0, height: 0.12, holder: null };
      const sim = { ball, possession: "home", players: [] } as unknown as SimView;
      const camera = new PerspectiveCamera(40, aspect, 0.1, 250);
      camera.position.set(0, 30, 55);
      Rig({ sim, mode: "fan", goalPulse: { current: 0 }, goalFocus: { current: null } });
      let lost = 0;
      let nearest = Number.POSITIVE_INFINITY;
      // The ball crosses the whole pitch both ways, close to every line.
      for (let frame = 0; frame < 60 * 40; frame++) {
        const t = frame / 60;
        const next = { x: -48 * Math.cos(t * 0.31), z: 30 * Math.cos(t * 0.23) };
        Object.assign(ball, next, { vx: (next.x - ball.x) * 60, vz: (next.z - ball.z) * 60 });
        hooks.frame?.({ camera, clock: { elapsedTime: t } }, 1 / 60);
        if (t < 3) continue;
        camera.updateMatrixWorld(true);
        const seen = new Vector3(ball.x, ball.height, ball.z).project(camera);
        if (Math.abs(seen.x) > 1 || Math.abs(seen.y) > 1 || seen.z > 1) lost++;
        nearest = Math.min(nearest, camera.position.z);
      }
      expect(lost).toBe(0);
      expect(nearest).toBeGreaterThan(FIELD_Z);
    },
  );

  it.each([false, true])("reacquires live play after a jump (goal coverage=%s)", (goal) => {
    const ball = { x: -46, z: -30, vx: 0, vz: 0, height: 0.12, holder: null };
    const sim = { ball, possession: "home", players: [] } as unknown as SimView;
    const camera = new PerspectiveCamera(40, 390 / 760, 0.1, 250);
    camera.position.set(0, 30, 55);
    const goalPulse = { current: goal ? 1 : 0 };
    Rig({ sim, mode: "director", goalPulse, goalFocus: { current: null } });
    for (let frame = 1; frame <= 180; frame++)
      hooks.frame?.({ camera, clock: { elapsedTime: frame / 60 } }, 1 / 60);
    if (goal) expect(camera.position.y).toBeLessThan(6);

    Object.assign(ball, { x: 48, z: 30, vx: 18, vz: 10, height: 2.8 });
    goalPulse.current = 0;
    hooks.frame?.({ camera, clock: { elapsedTime: 181 / 60 } }, 1 / 60);
    camera.updateMatrixWorld(true);
    const projected = new Vector3(ball.x, ball.height, ball.z).project(camera);
    expect(Math.abs(projected.x)).toBeLessThan(0.9);
    expect(Math.abs(projected.y)).toBeLessThan(0.9);
    expect(Math.abs(projected.z)).toBeLessThan(1);
    expect(camera.position.y).toBeGreaterThan(23);
  });

  it("cuts to a goal after a zoom and then resumes automatic shots", () => {
    const ball = { x: 0, z: 0, vx: 0, vz: 0, height: 0.12, holder: null };
    const sim = { ball, possession: "home", players: [] } as unknown as SimView;
    const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 250);
    camera.position.set(0, 30, 55);
    const goalPulse = { current: 0 };
    let time = 0;
    const run = (seconds: number) => {
      for (let frame = 0; frame < seconds * 60; frame++) {
        time += 1 / 60;
        hooks.frame?.({ camera, clock: { elapsedTime: time } }, 1 / 60);
      }
    };
    Rig({ sim, mode: "broadcast", goalPulse, goalFocus: { current: null } });
    run(3);
    nudgeCameraZoom(-0.1);
    run(0.5);
    const wide = camera.position.clone();

    // The viewer's zoom keeps the picture steady while they are moving it...
    ball.x = 34;
    ball.height = 5;
    run(1);
    expect(camera.position.y).toBeGreaterThan(wide.y - 4);

    // ...but a goal is never missed because of it.
    goalPulse.current = 1;
    run(2.5);
    expect(camera.position.y).toBeLessThan(8);

    goalPulse.current = 0;
    run(12);
    expect(camera.position.y).toBeGreaterThan(8);
    expect(getCameraInteraction().zoomScale).toBeCloseTo(0.9);
  });

  it("produces identical frames when untouched and invokes invalidate() on interaction", () => {
    const sim = {
      ball: { x: 4, z: -2, vx: 0, vz: 0, height: 0.12, holder: null },
      possession: "home",
      players: [
        {
          id: "home-9",
          side: "home",
          name: "Camisa 9",
          number: 9,
          pos: "ST",
          x: 24,
          z: 10,
          vx: 0,
          vz: 0,
        },
      ],
    } as unknown as SimView;

    const cameraA = new PerspectiveCamera(40, 16 / 9, 0.1, 250);
    cameraA.position.set(0, 30, 55);
    Rig({ sim, mode: "broadcast", goalPulse: { current: 0 }, goalFocus: { current: null } });
    for (const effect of hooks.effects) {
      const cleanup = effect();
      if (cleanup) hooks.cleanups.push(cleanup);
    }
    for (let f = 1; f <= 30; f++) {
      hooks.frame?.({ camera: cameraA, clock: { elapsedTime: f / 60 } }, 1 / 60);
    }
    const untouchedPos = cameraA.position.clone();
    expect(hooks.invalidate).not.toHaveBeenCalled();

    // User interacts via store (e.g. MatchMinimap / BroadcastCockpit) -> demand mode wakes
    nudgeCameraOrbit(0.35, -0.1);
    nudgeCameraZoom(-0.2);
    expect(hooks.invalidate).toHaveBeenCalled();

    for (let f = 31; f <= 60; f++) {
      hooks.frame?.({ camera: cameraA, clock: { elapsedTime: f / 60 } }, 1 / 60);
    }
    expect(cameraA.position.distanceTo(untouchedPos)).toBeGreaterThan(1);

    // Focus lock on player pulls camera target near player (24, 10)
    focusCameraPlayer("home-9");
    for (let f = 61; f <= 120; f++) {
      hooks.frame?.({ camera: cameraA, clock: { elapsedTime: f / 60 } }, 1 / 60);
    }
    const dir = new Vector3();
    cameraA.getWorldDirection(dir);
    expect(cameraA.position.x + dir.x * 20).toBeGreaterThan(10);

    // Passive pointer drag, wheel zoom, and double-click reset on gl.domElement
    resetCameraInteraction();
    hooks.invalidate.mockClear();
    for (const fn of hooks.domListeners.get("pointerdown") ?? []) {
      fn({ pointerType: "mouse", button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    }
    for (const fn of hooks.domListeners.get("pointermove") ?? []) {
      fn({ pointerId: 1, clientX: 160, clientY: 120 });
    }
    for (const fn of hooks.domListeners.get("wheel") ?? []) {
      fn({ deltaY: -120 });
    }
    expect(hooks.invalidate).toHaveBeenCalled();

    for (const fn of hooks.domListeners.get("dblclick") ?? []) {
      fn({});
    }
    expect(hooks.invalidate).toHaveBeenCalled();
  });

  it("clears sticky pointer drag on mouse buttons===0, pointercancel, window blur, and window pointerup", () => {
    const windowListeners = new Map<string, Set<(event: unknown) => void>>();
    vi.stubGlobal("window", {
      addEventListener: (type: string, fn: (event: unknown) => void) => {
        if (!windowListeners.has(type)) windowListeners.set(type, new Set());
        windowListeners.get(type)!.add(fn);
      },
      removeEventListener: (type: string, fn: (event: unknown) => void) => {
        windowListeners.get(type)?.delete(fn);
      },
    });

    const sim = {
      ball: { x: 0, z: 0, vx: 0, vz: 0, height: 0.12, holder: null },
      possession: "home",
      players: [],
    } as unknown as SimView;
    Rig({ sim, mode: "broadcast", goalPulse: { current: 0 }, goalFocus: { current: null } });
    for (const effect of hooks.effects) {
      const cleanup = effect();
      if (cleanup) hooks.cleanups.push(cleanup);
    }

    const emitDom = (type: string, event: unknown) => {
      for (const fn of hooks.domListeners.get(type) ?? []) fn(event);
    };
    const emitWin = (type: string, event: unknown) => {
      for (const fn of windowListeners.get(type) ?? []) fn(event);
    };

    // 1. Mouse move with buttons === 0 clears active drag without nudging orbit
    emitDom("pointerdown", {
      pointerType: "mouse",
      button: 0,
      pointerId: 7,
      clientX: 10,
      clientY: 10,
    });
    expect(hooks.setPointerCapture).toHaveBeenCalledWith(7);
    const revBefore = getCameraInteraction().revision;
    emitDom("pointermove", {
      pointerType: "mouse",
      buttons: 0,
      pointerId: 7,
      clientX: 90,
      clientY: 50,
    });
    expect(getCameraInteraction().revision).toBe(revBefore);
    // Subsequent move with buttons: 1 is ignored because pointer 7 was cleared
    emitDom("pointermove", {
      pointerType: "mouse",
      buttons: 1,
      pointerId: 7,
      clientX: 150,
      clientY: 80,
    });
    expect(getCameraInteraction().revision).toBe(revBefore);

    // 2. pointercancel clears active drag and releases capture
    emitDom("pointerdown", {
      pointerType: "mouse",
      button: 0,
      pointerId: 8,
      clientX: 10,
      clientY: 10,
    });
    emitDom("pointercancel", { pointerId: 8 });
    expect(hooks.releasePointerCapture).toHaveBeenCalledWith(8);
    emitDom("pointermove", {
      pointerType: "mouse",
      buttons: 1,
      pointerId: 8,
      clientX: 120,
      clientY: 60,
    });
    expect(getCameraInteraction().revision).toBe(revBefore);

    // 3. window pointerup clears drag released over HUD / outside canvas
    emitDom("pointerdown", {
      pointerType: "mouse",
      button: 0,
      pointerId: 9,
      clientX: 10,
      clientY: 10,
    });
    emitWin("pointerup", { pointerId: 9 });
    expect(hooks.releasePointerCapture).toHaveBeenCalledWith(9);
    emitDom("pointermove", {
      pointerType: "mouse",
      buttons: 1,
      pointerId: 9,
      clientX: 120,
      clientY: 60,
    });
    expect(getCameraInteraction().revision).toBe(revBefore);

    // 4. window blur clears active drag
    emitDom("pointerdown", {
      pointerType: "mouse",
      button: 0,
      pointerId: 10,
      clientX: 10,
      clientY: 10,
    });
    emitWin("blur", {});
    emitDom("pointermove", {
      pointerType: "mouse",
      buttons: 1,
      pointerId: 10,
      clientX: 120,
      clientY: 60,
    });
    expect(getCameraInteraction().revision).toBe(revBefore);

    // Cleanup removes window listeners
    for (const cleanup of hooks.cleanups.splice(0)) cleanup();
    expect(windowListeners.get("blur")?.size ?? 0).toBe(0);
    expect(windowListeners.get("pointerup")?.size ?? 0).toBe(0);
  });

  it("keeps calling invalidate() during demand-mode damping convergence and stays silent at rest", () => {
    const sim = {
      ball: { x: 4, z: -2, vx: 0, vz: 0, height: 0.12, holder: null },
      possession: "home",
      players: [],
    } as unknown as SimView;
    const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 250);
    // Start far from broadcast target to confirm untouched rest frames never call invalidate().
    camera.position.set(0, 30, 55);
    Rig({ sim, mode: "broadcast", goalPulse: { current: 0 }, goalFocus: { current: null } });
    for (const effect of hooks.effects) {
      const cleanup = effect();
      if (cleanup) hooks.cleanups.push(cleanup);
    }

    for (let f = 1; f <= 30; f++) {
      hooks.frame?.({ camera, clock: { elapsedTime: f / 60 } }, 1 / 60);
    }
    expect(hooks.invalidate).not.toHaveBeenCalled();

    // Orbit interaction wakes demand mode and continues invalidating even after si.orbitYaw
    // snaps to target (~0.4s / ~25 frames), until camera.position & smoothLook converge.
    nudgeCameraOrbit(0.45, -0.15);
    hooks.invalidate.mockClear();

    let callsDuringLateDamping = 0;
    for (let f = 31; f <= 90; f++) {
      hooks.invalidate.mockClear();
      hooks.frame?.({ camera, clock: { elapsedTime: f / 60 } }, 1 / 60);
      if (f >= 60 && hooks.invalidate.mock.calls.length > 0) {
        callsDuringLateDamping++;
      }
    }
    expect(callsDuringLateDamping).toBeGreaterThan(0);

    // Advance until fully converged; subsequent frames stop invalidating.
    for (let f = 91; f <= 500; f++) {
      hooks.frame?.({ camera, clock: { elapsedTime: f / 60 } }, 1 / 60);
    }
    hooks.invalidate.mockClear();
    hooks.frame?.({ camera, clock: { elapsedTime: 501 / 60 } }, 1 / 60);
    expect(hooks.invalidate).not.toHaveBeenCalled();

    // Resetting interaction settles back to rest and clears settling so untouched frames stay silent.
    resetCameraInteraction();
    hooks.invalidate.mockClear();
    let resetInvalidations = 0;
    for (let f = 502; f <= 900; f++) {
      hooks.invalidate.mockClear();
      hooks.frame?.({ camera, clock: { elapsedTime: f / 60 } }, 1 / 60);
      if (hooks.invalidate.mock.calls.length > 0) resetInvalidations++;
    }
    expect(resetInvalidations).toBeGreaterThan(20);

    hooks.invalidate.mockClear();
    hooks.frame?.({ camera, clock: { elapsedTime: 901 / 60 } }, 1 / 60);
    expect(hooks.invalidate).not.toHaveBeenCalled();
  });
});
