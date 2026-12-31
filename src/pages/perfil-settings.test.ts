import { describe, expect, it, vi } from "vitest";

import { mount } from "@/components/game/mounted.testing";

const state = vi.hoisted(() => ({
  career: null,
  isLoading: true,
  signedIn: true,
  status: "loading",
}));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/hooks/useCareer", () => ({ useCareer: () => state }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@/components/game/GameShell", () => ({ GameShell: () => null }));
vi.mock("@/components/game/ClubHeritagePanel", () => ({ ClubHonoursPanel: () => null }));
vi.mock("@/components/GuestCloudPrompt", () => ({ GuestCloudPrompt: () => null }));
vi.mock("@/components/PasskeySettings", () => ({ PasskeySettings: () => null }));
vi.mock("@/features/activity/ActivityRanking", () => ({ ActivityRanking: () => null }));
vi.mock("@/features/ads/AdMetricsPanel", () => ({ AdMetricsPanel: () => null }));
vi.mock("@/features/ads/AdZones", () => ({ SidebarAd: () => null }));

import { Perfil } from "./perfil";

describe("the account's settings without a career", () => {
  it("stay in place while the career is read again", () => {
    const draw = mount(Perfil, {});
    /** Where React finds them: another place among the children would start them again. */
    const place = () => {
      draw();
      const children = draw()[0]!.props["children"] as { type?: { name?: string } }[];
      return children.findIndex((child) => child?.type?.name === "AccountSecurity");
    };
    expect(place()).toBe(-1);

    Object.assign(state, { isLoading: false, status: "empty" });
    const shown = place();
    expect(shown).toBeGreaterThan(0);

    // Back from the authenticator app: the page reads the career once more.
    Object.assign(state, { isLoading: true, status: "loading" });
    expect(place()).toBe(shown);
    Object.assign(state, { isLoading: false, status: "error" });
    expect(place()).toBe(shown);

    state.signedIn = false;
    expect(place()).toBe(-1);
  });
});
