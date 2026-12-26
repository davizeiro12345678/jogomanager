import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import { playerForDisplay } from "@/game/player-development";
import type { CareerState, Player } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";
import { I18nContext } from "@/i18n/context";

const page = vi.hoisted(() => ({
  career: null as unknown,
  slots: [] as unknown[],
  slot: 0,
  selects: [] as { onChange: (event: { target: { value: string } }) => void }[],
}));

// The page's state is kept between drawings, in the order it asks for it.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (first: unknown) => {
    const at = page.slot++;
    if (!(at in page.slots)) page.slots[at] = typeof first === "function" ? first() : first;
    return [page.slots[at], (next: unknown) => (page.slots[at] = next)];
  },
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => createElement("a", null, children),
}));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({ career: page.career, isLoading: false }),
}));
vi.mock("@/components/game/GameShell", () => ({
  GameShell: ({ children }: { children: ReactNode }) => createElement("main", null, children),
}));
vi.mock("@/components/ui/native-select", () => ({
  NativeSelect: (props: (typeof page.selects)[number]) => (page.selects.push(props), null),
}));

import { StatsPage } from "./stats";

function draw() {
  Object.assign(page, { slot: 0, selects: [] });
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(StatsPage),
    ),
  );
}
const row = (html: string, player: Player) =>
  new RegExp(`<tr><th scope="row"><strong>${player.name}</strong>.*?</tr>`).exec(html)![0];

let career: CareerState;
beforeEach(() => {
  page.slots = [];
  career = initCareer("bra", "fla", "Ana");
});

describe("the statistics page", () => {
  it("compares two players in whole numbers, the ones their file shows", () => {
    const [first, second] = career.lineup.map((id) => career.players[id]!);
    const grown = { ...first!, pace: 72.139709, passing: 64.5000001 };
    career = { ...career, players: { ...career.players, [grown.id]: grown } };
    page.career = career;
    draw();
    page.selects[0]!.onChange({ target: { value: grown.id } });
    draw();
    page.selects[1]!.onChange({ target: { value: second!.id } });
    const duel = /<ul class="stats-duel">.*?<\/ul>/.exec(draw())![0];
    // What is read, on the screen and aloud; the length of a bar is not.
    expect(duel.replace(/ style="[^"]*"/g, "")).not.toMatch(/\d\.\d/);
    expect(duel).toContain(`>${playerForDisplay(grown, career).pace}</strong>`);
  });

  it("calls unhappy who complains in the dressing room, and nobody else", () => {
    const [settled, sad] = career.lineup.map((id) => career.players[id]!);
    career = {
      ...career,
      players: {
        ...career.players,
        // An old event marked him, and nothing has bothered him since.
        [settled!.id]: { ...settled!, ovr: 70, unhappy: true, morale: 90 },
        [sad!.id]: { ...sad!, ovr: 70, unhappy: false, morale: 30 },
      },
    };
    page.career = career;
    const html = draw();
    expect(row(html, sad!)).toContain("file-tag");
    expect(row(html, settled!)).not.toContain("file-tag");
    expect(html.match(/file-tag tone-warn/g)).toHaveLength(detectUnhappy(career).length);
  });
});
