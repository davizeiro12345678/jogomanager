import { act, createRoot, extend } from "@react-three/fiber";
import { createElement, type ReactNode } from "react";
import * as THREE from "three";
import { expect, it, vi } from "vitest";
import type { SimView } from "@/game/sim-contracts";
import { shade } from "@/game/player-model";
import { batchStaticStadium } from "@/game/static-stadium-batch";
import { StadiumProps, type PropsQuality } from "./Props";

vi.mock("./RigidActorBatch", () => ({ RigidActorBatch: () => null }));
vi.mock("./StaticBatch", () => ({
  StaticBatch: ({ children }: { children: ReactNode }) => children,
}));

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

function partsOf(root: THREE.Object3D): Part[] {
  const parts: Part[] = [];
  root.traverseVisible((object) => {
    if ((object as Part).isMesh) parts.push(object as Part);
  });
  return parts;
}

async function props(quality: PropsQuality, look: (props: THREE.Group) => void) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const { Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry } = THREE;
  const { MeshStandardMaterial, MeshBasicMaterial } = THREE;
  extend({ Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry, PlaneGeometry });
  extend({ MeshStandardMaterial, MeshBasicMaterial });
  const root = createRoot(new EventTarget());
  const gl = {
    domElement: new EventTarget(),
    render() {},
    setPixelRatio() {},
    setSize() {},
  };
  let group!: THREE.Group;
  await act(async () => {
    await root.configure({ gl, frameloop: "never" });
    const store = root.render(
      createElement(StadiumProps, {
        rings: 8,
        quality,
        homeColor: "#c4122e",
        awayColor: "#ffffff",
        sim: {} as SimView,
      }),
    );
    await vi.waitFor(() => expect(store.getState().scene.children).toHaveLength(1));
    group = store.getState().scene.children[0] as THREE.Group;
  });
  group.updateMatrixWorld(true);
  look(group);
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
}

it.each([
  // Four acrylic ends in one draw, both panes of the press rooms in another, and
  // the light on the floor of the tunnel.
  ["alta", 7, 3],
  ["baixa", 5, 2],
] as const)("merges the glass of the props (%s)", async (quality, before, after) => {
  await props(quality, (group) => {
    const glass = () => partsOf(group).filter(({ material }) => material.transparent);
    expect(glass()).toHaveLength(before);
    const batch = batchStaticStadium(group, { mergeFinishes: true });
    batch.hideSources();
    expect(glass()).toHaveLength(after);
    for (const { material } of glass()) {
      // Sorted by the middle of the pitch, it must not hide the rain behind it.
      expect(material.depthWrite).toBe(false);
      // The test is there for the batch alone: no pixel of the glass fails it.
      expect(material.alphaTest).toBeLessThan(material.opacity / 10);
    }
    batch();
  });
});

it("seats both benches in club colours, against a wall lighter than the frame", async () => {
  await props("baixa", (group) => {
    const boxes = partsOf(group).flatMap(({ geometry, material }) =>
      geometry instanceof THREE.BoxGeometry ? [{ ...geometry.parameters, material }] : [],
    );
    for (const club of ["#c4122e", "#ffffff"]) {
      const pure = new THREE.Color(club);
      const backs = boxes.filter(
        ({ width, height, depth, material }) =>
          width === 0.74 &&
          height === 0.8 &&
          depth === 0.12 &&
          material.color.getHexString() === new THREE.Color(shade(club, -0.45)).getHexString(),
      );
      expect(backs).toHaveLength(9);
      // The lighter tiers have no shade under this roof: in the pure colour the
      // whole row glowed. It still has to read as the colour of the club.
      const { r, g, b } = backs[0]!.material.color;
      expect(r + g + b).toBeLessThan((pure.r + pure.g + pure.b) * 0.5);
      expect(r >= g).toBe(pure.r >= pure.g);
      // A white kit must stay cloth, not a mirror of the floodlights.
      for (const { material } of backs) expect(material.roughness).toBe(0.95);
    }
    const light = (width: number, height: number) =>
      boxes
        .find((box) => box.width === width && box.height === height)!
        .material.color.getHSL({
          h: 0,
          s: 0,
          l: 0,
        }).l;
    expect(light(11.4, 2.3)).toBeGreaterThan(light(11.4, 0.5) * 2);
  });
});
