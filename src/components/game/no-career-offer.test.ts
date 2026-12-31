import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

const account = vi.hoisted(() => ({ signedIn: true as boolean | null, status: "empty" }));
vi.mock("@/hooks/useCareer", () => ({ useCareer: () => ({ career: null, ...account }) }));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/components/game/BringGuestCareer", () => ({ BringGuestCareer: () => "OFERTA" }));

import { NoCareer } from "./screen-kit";

const draw = (state: Partial<typeof account>) => {
  Object.assign(account, { signedIn: true, status: "empty" }, state);
  return renderToStaticMarkup(createElement(NoCareer));
};

it("offers the guest's career only to an account that is known to have none", async () => {
  // The offer is fetched on demand: the first drawing asks for it.
  await vi.waitFor(() => expect(draw({})).toContain("OFERTA"));
  for (const signedIn of [false, null]) expect(draw({ signedIn })).not.toContain("OFERTA");
  for (const status of ["tombstoned", "offline", "error", "loading"])
    expect(draw({ status })).not.toContain("OFERTA");
});
