import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { mount, textOf } from "./mounted.testing";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
const reader = vi.hoisted(() => ({ lang: "pt-BR" }));
vi.mock("@/i18n/context", () => ({ useT: () => reader }));

import { matchLoadingMessages } from "@/i18n/match-loading-messages";
import { MatchLoading } from "./MatchLoading";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("window", { ...globalThis, addEventListener() {}, removeEventListener() {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each(["pt-BR", "en", "es"] as const)(
  "only the career hears about its own tools (%s)",
  (lang) => {
    reader.lang = lang;
    const words = matchLoadingMessages(lang);
    const shown = (career: boolean) => {
      const draw = mount(MatchLoading, { career });
      let text = "";
      for (let tip = 0; tip < 6; tip++) {
        text += textOf(draw()[0]);
        vi.advanceTimersByTime(4500);
      }
      return text;
    };
    const quick = shown(false);
    const career = shown(true);
    for (const tip of [words.cameraTip, words.graphicsTip, words.speedTip]) {
      expect(quick).toContain(tip);
      expect(career).toContain(tip);
    }
    for (const tip of [words.halftimeTip, words.substitutionsTip]) {
      expect(quick).not.toContain(tip);
      expect(career).toContain(tip);
    }
  },
);
