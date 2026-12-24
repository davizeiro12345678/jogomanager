import { describe, expect, it } from "vitest";

import {
  DEFAULT_BROADCAST,
  DEFAULT_VISUAL,
  migrateVisualSettings,
  normalizeBroadcastPreferences,
  setVisual,
} from "./visual-settings";

describe("broadcast visual preferences", () => {
  it("keeps only stable camera IDs and caps cockpit favorites", () => {
    const preferences = normalizeBroadcastPreferences({
      camera: "director",
      directorAuto: true,
      replayCamera: "goal",
      favorites: ["director", "goal", "legacy", "skycam", "director", "fan"],
    });

    expect(preferences.camera).toBe("director");
    expect(preferences.directorAuto).toBe(true);
    expect(preferences.replayCamera).toBe("goal");
    expect(preferences.favorites).toEqual(["director", "goal", "skycam", "fan"]);
  });

  it("migrates v2 settings without invalidating old graphics choices", () => {
    const migrated = migrateVisualSettings({
      version: 2,
      quality: "alta",
      camera: "director",
      cameraFavorites: ["director", "tactical", "bad-id"],
      replayCamera: "inherit",
    });

    expect(migrated.quality).toBe("alta");
    expect(migrated.broadcast).toMatchObject({
      camera: "director",
      directorAuto: true,
      favorites: ["director", "tactical"],
      replayCamera: "inherit",
    });
  });

  it("falls back safely when storage is malformed", () => {
    expect(normalizeBroadcastPreferences(null)).toEqual(DEFAULT_BROADCAST);
    expect(
      normalizeBroadcastPreferences({
        camera: "removed-camera",
        replayCamera: "stale",
        favorites: "stale",
      }),
    ).toEqual(DEFAULT_BROADCAST);
  });

  it("ignores prototype keys when migrating legacy mowByClub or v3 byClub", () => {
    const legacyPayload = JSON.parse(
      '{"mowByClub":{"club-1":"checkered","__proto__":"striped","constructor":"solid","prototype":"rings"}}',
    ) as Record<string, unknown>;
    const migrated = migrateVisualSettings(legacyPayload);

    expect(migrated.byClub?.["club-1"]).toEqual({ mow: "checkered" });
    expect(Object.prototype.hasOwnProperty.call(migrated.byClub ?? {}, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(migrated.byClub ?? {}, "constructor")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(migrated.byClub ?? {}, "prototype")).toBe(false);
    expect(Object.getPrototypeOf(migrated.byClub)).toBeNull();

    const v3Payload = JSON.parse(
      '{"version":3,"byClub":{"club-2":{"mow":"rings"},"__proto__":{"mow":"solid"},"constructor":{"mow":"solid"}}}',
    ) as Record<string, unknown>;
    const migratedV3 = migrateVisualSettings(v3Payload);

    expect(migratedV3.byClub?.["club-2"]).toEqual({ mow: "rings" });
    expect(Object.prototype.hasOwnProperty.call(migratedV3.byClub ?? {}, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(migratedV3.byClub ?? {}, "constructor")).toBe(
      false,
    );
    expect(Object.getPrototypeOf(migratedV3.byClub)).toBeNull();
  });

  it("defaults legacy visual settings to frameTarget auto and preserves 60/120 choices", () => {
    expect(DEFAULT_VISUAL.frameTarget).toBe("auto");
    expect(setVisual({ frameTarget: 120 }).frameTarget).toBe(120);
    expect(setVisual({ frameTarget: 60 }).frameTarget).toBe(60);
    expect(setVisual({ frameTarget: "invalid" as never }).frameTarget).toBe("auto");
  });
});
