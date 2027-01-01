import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  career: null as unknown,
  user: null as string | null,
  said: [] as string[],
}));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("sonner", () => ({ toast: { error: (text: string) => state.said.push(text) } }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => () => undefined,
}));
vi.mock("@/lib/wallet-items.functions", () => ({ spendScoutReportFn: () => undefined }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => state.user }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: state.career, settling: null, status: "ready", update: () => true }),
}));
vi.mock("@/hooks/usePaidCareerChanges", () => ({
  usePaidCareerChanges: () => ({
    locked: false,
    charge: () => Promise.reject(new Error("offline")),
  }),
}));

import { mount, settled } from "@/components/game/mounted.testing";
import { initCareer } from "@/game/career";
import { ScoutingPage } from "./scouting";

it("asks a guest to sign in, and tells a signed-in coach that the connection failed", async () => {
  state.career = initCareer("bra", "fla", "Ana");
  for (const user of [null, "ana"]) {
    state.user = user;
    const paid = mount(ScoutingPage, {})().filter((node) => "loading" in node.props);
    for (const node of paid) (node.props["onClick"] as () => void)();
    await settled();
  }
  expect(state.said).toHaveLength(2);
  expect(state.said[0]).toMatch(/entre|conta/i);
  expect(state.said[1]).not.toBe(state.said[0]);
});
