import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ career: null as unknown, saved: null as unknown }));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useCareer: () => ({
    career: state.career,
    settling: null,
    status: "ready",
    update: (next: unknown) => {
      state.saved = next;
      return true;
    },
  }),
}));
vi.mock("@/hooks/usePaidCareerChanges", () => ({
  usePaidCareerChanges: () => ({ locked: false }),
}));

import { mount, textOf } from "@/components/game/mounted.testing";
import { Button } from "@/components/ui/button";
import { initCareer } from "@/game/career";
import { drillDoneThisRound } from "@/game/training-drills";
import type { CareerState } from "@/game/types";
import { TrainingPage } from "./training";

it("opens with one drill, the reason for it and the button that trains", () => {
  state.career = initCareer("bra", "fla", "Ana");
  const page = mount(TrainingPage, {})();
  const drill = page.find((node) => "tip" in node.props)!;
  const nodes = mount(drill.type as (props: object) => unknown, drill.props)();
  const first = nodes.find((node) => String(node.props["className"]).includes("file-decision"))!;
  expect(textOf(first)).toMatch(/Exercício indicado: .+Setor mais fraco entre os titulares/);
  const train = nodes.find((node) => node.type === Button)!;
  (train.props["onClick"] as () => void)();
  expect(drillDoneThisRound(state.saved as CareerState)).not.toBeNull();
});
