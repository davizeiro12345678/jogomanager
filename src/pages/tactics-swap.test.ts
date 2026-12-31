import { beforeEach, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";

const now = vi.hoisted(() => ({ career: null as unknown, saving: false, answer: true }));
const update = vi.hoisted(() => vi.fn((_next: { lineup: string[] }) => now.answer));
const said = vi.hoisted(() => vi.fn());

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR", t: (key: string) => key }) }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: now.career, settling: null, saving: now.saving, update }),
}));
vi.mock("@/lib/onboarding-progress", () => ({ useMarkOnboardingVisit: () => undefined }));
vi.mock("sonner", () => ({ toast: { error: said } }));

import { mount } from "@/components/game/mounted.testing";
import { LineupPitch } from "@/components/game/squad/LineupPitch";
import { TacticsPage } from "./tactics";

const career = initCareer("bra", "fla", "Ana");
const page = () => {
  const draw = mount(TacticsPage, {});
  return (slot: number) => {
    const pitch = draw().find(({ type }) => type === LineupPitch)!;
    (pitch.props["onPress"] as (slot: number) => void)(slot);
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(now, { career, saving: false, answer: true });
});

it("keeps the first tap while the last change is saved, so the second one can be repeated", () => {
  const tap = page();
  tap(1);
  now.saving = true;
  tap(2);
  expect(update).not.toHaveBeenCalled();
  now.saving = false;
  tap(2);
  expect(update).toHaveBeenCalledOnce();
  const { lineup } = update.mock.calls[0]![0];
  expect([lineup[1], lineup[2]]).toEqual([career.lineup[2], career.lineup[1]]);
});

it("says so when the career could not take the change", () => {
  now.answer = false;
  const tap = page();
  tap(1);
  tap(2);
  expect(said).toHaveBeenCalledOnce();
});
