import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ isLoading: true, emptyStateDownloads: 0 }));

vi.mock("@/hooks/useCareer", async (original) => ({
  ...(await original<typeof import("@/hooks/useCareer")>()),
  useCareer: () => ({ career: null, update: vi.fn(), isLoading: state.isLoading }),
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/components/game/screen-kit", () => {
  state.emptyStateDownloads += 1;
  return { NoCareer: () => null };
});

import { MatchPage } from "./match";

describe("entering the match while the save is being read", () => {
  beforeEach(() => {
    state.isLoading = true;
  });

  it("shows the stadium loader, never loose text on an empty page", () => {
    const markup = renderToStaticMarkup(createElement(MatchPage));
    expect(markup).toMatch(/^<main><div role="status"[^>]*class="match-loading"/);
    expect(markup).not.toContain("Carregando carreira");
  });

  it("does not download the empty state before knowing there is no career", () => {
    renderToStaticMarkup(createElement(MatchPage));
    expect(state.emptyStateDownloads).toBe(0);
  });
});
