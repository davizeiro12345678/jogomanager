import { expect, it, vi } from "vitest";

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);

import { mount } from "@/components/game/mounted.testing";
import type { AccessibilityPreferences } from "@/lib/accessibility-preferences";
import { AccessibilityProvider } from "./AccessibilityProvider";

it("puts the reading choices back and leaves the voice of the match alone", () => {
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal("document", { documentElement: { dataset: {} } });
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: false, addEventListener: () => undefined }),
    addEventListener: () => undefined,
  });
  const draw = mount(AccessibilityProvider, { children: null });
  const context = () =>
    draw()[0]!.props["value"] as {
      preferences: AccessibilityPreferences;
      update: (patch: Partial<AccessibilityPreferences>) => void;
      reset: () => void;
    };
  context();
  context().update({ textSize: "large", contrast: "high", narration: "voice", volume: 0.3 });
  context().reset();
  expect(context().preferences).toMatchObject({
    textSize: "normal",
    contrast: "standard",
    narration: "voice",
    volume: 0.3,
  });
  vi.unstubAllGlobals();
});
