import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { LED_ADVERTS, ledSlide } from "@/game/stadium-led";
import { AdBoards } from "./StadiumAds";

const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  dims: [] as unknown[],
  webgl2: true,
}));
vi.mock("@react-three/fiber", () => ({
  useThree: (pick: (state: { gl: unknown }) => unknown) =>
    pick({ gl: observed.webgl2 ? { isWebGLRenderer: true } : { isWebGPURenderer: true } }),
  useFrame: () => undefined,
}));
vi.mock("./textures/ads", async () => {
  const { Texture } = await import("three");
  return {
    adTexture: (...from: unknown[]) => {
      observed.dims.push(from[3]);
      return new Texture();
    },
    retainAdTexture: () => () => undefined,
  };
});
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useMemo: (factory: () => unknown, deps: readonly unknown[]) => {
      const value = actual.useMemo(factory, deps);
      observed.memos.push(value);
      return value;
    },
  };
});
beforeEach(() => {
  observed.memos.length = 0;
  observed.dims.length = 0;
  observed.webgl2 = true;
});
function boards(night: boolean) {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    return renderToStaticMarkup(
      createElement(AdBoards, { homeColor: "#195db3", awayColor: "#c4122e", night }),
    );
  } finally {
    log.mockRestore();
  }
}
function fragment() {
  boards(false);
  const compile = observed.memos.find((value) => typeof value === "function") as (
    shader: unknown,
  ) => void;
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  compile(shader);
  return shader.fragmentShader;
}

describe("advertising boards", () => {
  it("shows one whole advert on every panel, at rest and while it slides", () => {
    const line = /vec2 ad = vec2\(vEmissiveMapUv\.x - (.*?), vEmissiveMapUv\.y\);/.exec(
      fragment(),
    )!;
    const jump = new Function("floor", "vLedUv", `return ${line[1]};`) as (
      floor: typeof Math.floor,
      vLedUv: { x: number },
    ) => number;
    for (const time of [0, 0.3, 0.6, 5, 9.4, 40.7])
      for (let panel = 0; panel < 3 * LED_ADVERTS; panel++)
        for (const across of [0.01, 0.5, 0.99]) {
          const x = (panel + across) / LED_ADVERTS;
          const offset = ledSlide(time, false);
          const read = x + offset - jump(Math.floor, { x });
          expect(read).toBeCloseTo(offset + across / LED_ADVERTS, 9);
        }
  });

  it("reads the ribbon once, with gradients that know no joint between panels", () => {
    const source = fragment();
    expect(source).not.toContain("#include <emissivemap_fragment>");
    expect(source.match(/\(\s*emissiveMap\b/g)).toHaveLength(1);
    expect(source).toContain("dFdx(vEmissiveMapUv), dFdy(vEmissiveMapUv)");
    // The goal text comes after the advert and still replaces it.
    expect(source.indexOf("textureGrad(emissiveMap")).toBeLessThan(
      source.indexOf("ledGoalText(vLedUv)"),
    );
  });

  it("calms the boards at night only where one advert fills them all", () => {
    const level = (night: boolean) => /emissiveIntensity="([^"]+)"/.exec(boards(night))![1];
    expect([level(false), level(true)]).toEqual(["1.5", "0.8"]);
    expect(observed.dims).toEqual([true, true]);
    observed.webgl2 = false;
    expect([level(false), level(true)]).toEqual(["1.5", "1"]);
    expect(observed.dims.slice(2).some(Boolean)).toBe(false);
  });
});
