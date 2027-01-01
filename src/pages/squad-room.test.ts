import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";

const state = vi.hoisted(() => ({ career: null as unknown, rows: [] as string[] }));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useCareer: () => ({ career: state.career, settling: null, status: "ready", update: () => true }),
}));
vi.mock("@/hooks/usePaidCareerChanges", () => ({
  usePaidCareerChanges: () => ({ locked: false }),
}));
vi.mock("@/lib/onboarding-progress", () => ({ useMarkOnboardingVisit: () => undefined }));
vi.mock("@/components/game/squad/room-talk", async (original) => ({
  ...(await original<typeof import("@/components/game/squad/room-talk")>()),
  openTalk: (pid: string) => state.rows.includes(pid),
}));

import { mount } from "@/components/game/mounted.testing";
import { DressingRoom } from "@/components/game/squad/DressingRoom";
import { SquadFirst } from "@/components/game/squad/SquadFirst";
import { SquadPage } from "./squad";

beforeEach(() => {
  state.career = initCareer("bra", "fla", "Ana");
});

describe("the way from the first case to its talk", () => {
  const open = (pid: string) => {
    const draw = mount(SquadPage, {});
    const part = (component: unknown) => draw().find((node) => node.type === component)!;
    expect(part(DressingRoom).props["expanded"]).toBe(false);
    (part(SquadFirst).props["onTalk"] as (pid: string) => void)(pid);
    return part(DressingRoom).props["expanded"];
  };

  it("lists everyone when the player is not among the three shown", () => {
    state.rows = ["first", "second", "third"];
    expect(open("fourth")).toBe(true);
  });

  it("leaves the list as it is when his row is there", () => {
    state.rows = ["first"];
    expect(open("first")).toBe(false);
  });
});
