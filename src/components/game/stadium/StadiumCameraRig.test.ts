import { beforeEach, describe, expect, it, vi } from "vitest";
import { PerspectiveCamera, Vector3 } from "three";
import type { SimView } from "@/game/sim-contracts";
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
  };
});
vi.mock("@react-three/fiber", () => ({
  useFrame: (frame: Frame) => {
    hooks.frame = frame;
  },
}));

describe("Director camera handoff", () => {
  beforeEach(() => {
    hooks.slots.length = 0;
    hooks.index = 0;
    hooks.frame = undefined;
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
});
