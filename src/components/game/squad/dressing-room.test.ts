import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import { detectUnhappy, applyTalk, settlePromises, talkTo } from "@/game/unhappy";
import { I18nContext } from "@/i18n/context";
import { squadMessages } from "@/i18n/squad-messages";
import { talkAnswer, talkMessages } from "@/i18n/talk-messages";

const room = vi.hoisted(() => ({
  slots: [] as unknown[],
  slot: 0,
  buttons: [] as { children: ReactNode; onClick: () => void }[],
}));

// The room's state is kept between drawings, in the order it asks for it.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  const slot = (first: () => unknown) => {
    const at = room.slot++;
    if (!(at in room.slots)) room.slots[at] = first();
    return at;
  };
  return {
    ...react,
    useEffect: () => undefined,
    useRef: (first: unknown) => room.slots[slot(() => ({ current: first }))],
    useState: (first: unknown) => {
      const at = slot(() => (typeof first === "function" ? first() : first));
      return [room.slots[at], (next: unknown) => (room.slots[at] = next)];
    },
  };
});
vi.mock("@/components/ui/button", () => ({
  Button: (props: (typeof room.buttons)[number]) => (
    room.buttons.push(props),
    createElement("button", null, props.children)
  ),
}));

import { DressingRoom } from "./DressingRoom";

const PRAISE = talkMessages("pt-BR").elogiar;
let career: CareerState;
const update = (next: CareerState) => ((career = next), true);

function draw() {
  Object.assign(room, { slot: 0, buttons: [] });
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang: "pt-BR", setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(DressingRoom, {
        career,
        update,
        locked: false,
        words: squadMessages("pt-BR"),
        expanded: false,
        onExpand: () => undefined,
      }),
    ),
  );
}

/** A starter whose only trouble is his morale, in a round where praise reaches him. */
function lowStarter(morale: number, settles: boolean) {
  const base = initCareer("bra", "fla", "Ana");
  for (let round = 1; round < 30; round++)
    for (const pid of base.lineup) {
      const players = Object.fromEntries(
        Object.entries(base.players).map(([id, p]) => [
          id,
          // Nobody else complains: no star on the bench and no star badly paid.
          { ...p, ovr: Math.min(p.ovr, 70), morale: id === pid ? morale : 80 },
        ]),
      );
      const state = { ...base, round, players } as CareerState;
      const complaint = detectUnhappy(state).find((g) => g.pid === pid);
      if (!complaint) continue;
      const told = talkTo(state, state.players[pid]!, complaint, "elogiar");
      const after = applyTalk(state, pid, "elogiar", told);
      if (told.ok && detectUnhappy(after).length === (settles ? 0 : 1)) return { state, pid };
    }
  throw new Error("no such starter");
}

beforeEach(() => {
  room.slots = [];
});

describe("an open promise", () => {
  it("names the last round that counts, not the one that opens with the verdict", () => {
    const base = { ...initCareer("bra", "fla", "Ana"), round: 5 };
    const [pid] = base.lineup as [string, ...string[]];
    career = applyTalk(base, pid, "prometer", { ok: true } as ReturnType<typeof talkTo>);
    const said = Number(/ até a rodada (\d+)/.exec(draw())![1]);
    // As the round after it opens the promise is over, kept or broken.
    const open = (round: number) => settlePromises({ ...career, round }, []).promises?.length ?? 0;
    expect(open(said)).toBe(1);
    expect(open(said + 1)).toBe(0);
  });
});

describe("the answer to a talk in the dressing room", () => {
  const answered = (pid: string) =>
    talkAnswer("elogiar", true, talkMessages("pt-BR")).replace("{name}", career.players[pid]!.name);
  const praise = () => {
    draw();
    room.buttons.find((button) => button.children === PRAISE)!.onClick();
    return draw();
  };

  it("is still read when the talk settles the complaint and its row leaves", () => {
    const { state, pid } = lowStarter(44, true);
    career = state;
    const html = praise();
    expect(html).not.toContain("dressing-room-list");
    expect(html).toContain(answered(pid));
  });

  it("stays in the player's row, once, while he goes on complaining", () => {
    const { state, pid } = lowStarter(20, false);
    career = state;
    const html = praise();
    expect(html.split(answered(pid))).toHaveLength(2);
    expect(/<li>.*?<\/li>/.exec(html)![0]).toContain(answered(pid));
  });
});
