import { describe, expect, it } from "vitest";

import { cameraNames } from "@/i18n/camera-messages";

import {
  CAMERA_CYCLE,
  CAMERA_OPTIONS,
  SHOT_SPECS,
  cameraOption,
  camerasForCategory,
  isCameraMode,
  nextCameraMode,
  shotSpec,
  type CameraMode,
} from "./camera-modes";

describe("camera mode catalog", () => {
  it("keeps the new director, sideline and skycam modes discoverable", () => {
    const ids = CAMERA_OPTIONS.map((option) => option.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["director", "sideline", "skycam"]));
    expect(cameraOption("director").category).toBe("transmissao");
    expect(cameraOption("sideline").category).toBe("imersao");
  });

  it("gives every camera its own short name in every language", () => {
    for (const lang of ["pt-BR", "en", "es"] as const) {
      const names = CAMERA_OPTIONS.map(({ id }) => cameraNames(lang)[id]);
      expect(new Set(names).size).toBe(CAMERA_OPTIONS.length);
      expect(names.filter((name) => !name || name.length > 9)).toEqual([]);
    }
  });

  it("cycles every available mode and returns to the opening broadcast camera", () => {
    let current: CameraMode = CAMERA_CYCLE[0]!;
    for (let index = 0; index < CAMERA_CYCLE.length; index++) current = nextCameraMode(current);

    expect(current).toBe("broadcast");
    expect(nextCameraMode("cinematic")).toBe("skycam");
  });

  it("exposes grouped controls and director-safe shot specifications", () => {
    expect(camerasForCategory("cinema").map((option) => option.id)).toEqual(
      expect.arrayContaining(["cinematic", "rail", "player", "goal"]),
    );
    expect(SHOT_SPECS.every((spec) => spec.minimumHoldMs >= 2000)).toBe(true);
    expect(shotSpec("return-tv").fallbackCamera).toBe("broadcast");
    expect(isCameraMode("director")).toBe(true);
    expect(isCameraMode("legacy-cam")).toBe(false);
  });
});
