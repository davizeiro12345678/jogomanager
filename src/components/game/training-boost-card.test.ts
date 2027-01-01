import { beforeEach, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";

const now = vi.hoisted(() => ({ user: null as string | null | undefined, boost: {} as object }));

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => now.user }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof import("@tanstack/react-query")>()),
  useQuery: () => now.boost,
  useQueryClient: () => ({}),
}));

import { mount, textOf } from "./mounted.testing";
import { TrainingBoostCard } from "./TrainingBoostCard";

const words = () =>
  mount(TrainingBoostCard, { career: initCareer("bra", "fla", "Ana"), paid: { locked: false } })()
    .map(textOf)
    .join("\n");

beforeEach(() => {
  now.boost = { isError: false, data: undefined };
});

it("asks only a guest to sign in", () => {
  now.user = null;
  expect(words()).toContain("Entre na conta");
  now.user = "ana";
  now.boost = { isError: true, isFetched: true, data: undefined };
  expect(words()).not.toContain("Entre na conta");
  expect(words()).toContain("Tentar de novo");
});

it("does not say that nothing is stored before the answer arrives", () => {
  now.user = "ana";
  expect(words()).not.toContain("Guardados: 0");
  now.boost = { isError: false, data: { boostsLeft: 0 } };
  expect(words()).toContain("Guardados: 0");
});

it("keeps the pressed button while it tries again", () => {
  now.user = "ana";
  // The query forgets its error as soon as it is asked again.
  now.boost = { isError: false, isFetched: true, isFetching: true, data: undefined };
  expect(words()).toContain("Tentar de novo");
});
