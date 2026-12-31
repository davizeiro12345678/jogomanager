import { beforeEach, describe, expect, it, vi } from "vitest";
import { Children, createElement, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TYPICAL_REFLECTION } from "@/game/graphics/material-environment";
import type { TimeOfDay, Weather } from "@/game/matchday";
import { StadiumEnvironment } from "./StadiumEnvironment";

const observed = vi.hoisted(() => ({
  environments: [] as { resolution: number }[],
  backgrounds: [] as unknown[],
  lights: [] as Record<string, unknown>[],
}));

vi.mock("@/components/game/LightboxEnvironment", () => ({
  LightboxEnvironment: ({ children, ...props }: { children: ReactNode; resolution: number }) => {
    observed.environments.push(props);
    return Children.toArray(children).filter((child) => {
      if (isValidElement(child) && child.type === "color") {
        observed.backgrounds.push(child.props);
        return false;
      }
      return true;
    });
  },
}));
vi.mock("@react-three/drei", () => ({
  Lightformer: (props: Record<string, unknown>) => {
    observed.lights.push(props);
    return null;
  },
}));

beforeEach(() => {
  observed.environments.length = 0;
  observed.backgrounds.length = 0;
  observed.lights.length = 0;
});

describe("stadium environment capture", () => {
  it("uses React's memo boundary for its primitive lighting inputs", () => {
    expect(StadiumEnvironment).toMatchObject({
      $$typeof: Symbol.for("react.memo"),
      compare: null,
    });
  });

  it.each([
    ["dia", "seco", "alta", 1, 128, "#8fbfe8", "#fff3dc", 1.44, "#243d2b", "#d5e3ef"],
    ["dia", "molhado", "media", 1, 64, "#8fbfe8", "#fff3dc", 1.38, "#243d2b", "#d5e3ef"],
    ["dia", "chuva", "alta", 0.75, 96, "#708895", "#e4edf3", 1.55, "#203027", "#d5e3ef"],
    ["dia", "neve", "media", 0.5, 32, "#9aa8b4", "#e4edf3", 1.55, "#50636e", "#d5e3ef"],
    ["entardecer", "seco", "alta", 1, 128, "#63566b", "#ffcf9a", 1.45, "#243d2b", "#ff9b5c"],
    ["entardecer", "molhado", "media", 1, 64, "#63566b", "#ffcf9a", 1.45, "#243d2b", "#ff9b5c"],
    ["entardecer", "chuva", "alta", 1, 128, "#56616c", "#e4edf3", 1.55, "#203027", "#d5e3ef"],
    ["entardecer", "neve", "media", 1, 64, "#56616c", "#e4edf3", 1.55, "#50636e", "#d5e3ef"],
    ["noite", "seco", "alta", 1, 128, "#050a14", "#eaf2ff", 1.05, "#08131a", "#d5e3ef"],
    ["noite", "molhado", "media", 1, 64, "#050a14", "#eaf2ff", 1.05, "#08131a", "#d5e3ef"],
    ["noite", "chuva", "alta", 1, 128, "#07101a", "#eaf2ff", 1.18, "#08131a", "#d5e3ef"],
    ["noite", "neve", "media", 1, 64, "#07101a", "#eaf2ff", 1.18, "#182d3e", "#d5e3ef"],
  ] as const)(
    "preserves the %s/%s/%s lighting contract at texture scale %s",
    (time, weather, quality, textureScale, resolution, sky, key, intensity, ground, rim) => {
      renderToStaticMarkup(
        createElement(StadiumEnvironment, { time, weather, quality, textureScale }),
      );
      expect(observed.environments).toEqual([
        // Held by the environment, which applies it again on every new capture.
        { resolution, environmentIntensity: TYPICAL_REFLECTION },
      ]);
      expect(observed.backgrounds).toEqual([{ attach: "background", args: [sky] }]);
      const sideOrCorner =
        time === "dia"
          ? [
              {
                intensity: 1.2,
                color: "#dceaff",
                position: [-30, 14, 0],
                "rotation-y": Math.PI / 2,
                scale: [60, 8, 1],
              },
              {
                intensity: 1.2,
                color: "#dceaff",
                position: [30, 14, 0],
                "rotation-y": -Math.PI / 2,
                scale: [60, 8, 1],
              },
            ]
          : [
              [-32, 18, -24],
              [32, 18, -24],
              [-32, 18, 24],
              [32, 18, 24],
            ].map((position) => ({
              intensity: time === "noite" ? 6.0 : 3.2,
              color: key,
              position,
              target: [0, 0, 0],
              scale: [8, 4, 1],
            }));
      expect(observed.lights).toEqual([
        {
          intensity,
          color: key,
          position: [0, 24, 0],
          rotation: [Math.PI / 2, 0, 0],
          scale: [60, 60, 1],
        },
        ...sideOrCorner,
        {
          intensity: time === "noite" ? 0.4 : 0.8,
          color: rim,
          position: [0, 6, -40],
          scale: [60, 8, 1],
        },
        {
          intensity: weather === "neve" ? 0.85 : 0.45,
          color: ground,
          position: [0, -18, 0],
          rotation: [-Math.PI / 2, 0, 0],
          scale: [120, 120, 1],
        },
      ]);
    },
  );

  it("leaves low quality without an IBL capture", () => {
    for (const time of ["dia", "entardecer", "noite"] satisfies TimeOfDay[])
      for (const weather of ["seco", "molhado", "chuva", "neve"] satisfies Weather[])
        renderToStaticMarkup(
          createElement(StadiumEnvironment, { time, weather, quality: "baixa", textureScale: 1 }),
        );
    expect(observed.environments).toEqual([]);
    expect(observed.lights).toEqual([]);
  });
});
