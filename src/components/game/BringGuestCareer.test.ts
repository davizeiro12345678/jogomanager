import { beforeEach, describe, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";
import type { Lang } from "@/i18n/locale-catalog";
import { mount, press, settled, textOf, type Drawn } from "./mounted.testing";

const screen = vi.hoisted(() => ({
  lang: "pt-BR" as string,
  error: vi.fn(),
  load: vi.fn<() => Promise<unknown>>(),
}));
vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("sonner", () => ({ toast: { error: screen.error } }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: screen.lang }) }));
vi.mock("@/lib/career.functions", () => ({ loadCareer: screen.load }));

import { readLocalCareer } from "@/lib/offline/store";
import { BringGuestCareer } from "./BringGuestCareer";

const GUEST = "manager3d.career.v2.guest";
const guest: CareerState = { ...initCareer("bra", "fla", "Ana"), season: 2, round: 7 };
let stored: Map<string, string>;
const create = vi.fn<(career: CareerState) => Promise<boolean>>();
const retry = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  screen.lang = "pt-BR";
  screen.load.mockResolvedValue(null);
  stored = new Map([[GUEST, JSON.stringify(guest)]]);
  const localStorage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  };
  vi.stubGlobal("window", { localStorage });
  vi.stubGlobal("localStorage", localStorage);
});

async function open() {
  const draw = mount(BringGuestCareer, { create, retry });
  expect(draw()).toEqual([]);
  // The migration is fetched on demand.
  await vi.waitFor(() => expect(textOf(draw())).not.toBe(""), { timeout: 5000 }).catch(() => null);
  return draw;
}
const button = (drawn: Drawn[]) => drawn.find((node) => "onClick" in node.props);

describe("the career played before signing in", () => {
  it.each([
    ["pt-BR", "Flamengo, temporada 2, rodada 7", "Trazer esta carreira"],
    ["en", "Flamengo, season 2, round 7", "Bring this career"],
    ["es", "Flamengo, temporada 2, jornada 7", "Traer esta carrera"],
  ] as const)("is named and offered in %s, never brought by itself", async (lang, where, label) => {
    screen.lang = lang satisfies Lang;
    const draw = await open();
    expect(textOf(draw())).toContain(where);
    expect(textOf(button(draw()))).toBe(label);
    expect(create).not.toHaveBeenCalled();
  });

  it("enters the account once, and stays on this device as it was", async () => {
    let answer!: (created: boolean) => void;
    create.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const draw = await open();
    const before = stored.get(GUEST);
    const first = press(button(draw()));
    void press(button(draw()));
    await settled();
    expect(button(draw())!.props).toMatchObject({ disabled: true });
    answer(true);
    await first;
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]![0]).toMatchObject({
      clubId: "fla",
      managerName: "Ana",
      season: 2,
      round: 7,
    });
    expect(stored.get(GUEST)).toBe(before);
    expect(readLocalCareer(null)).toMatchObject({ clubId: "fla", season: 2, round: 7 });
    expect(screen.error).not.toHaveBeenCalled();
    expect(retry).not.toHaveBeenCalled();
  });

  it.each([
    ["refused", () => Promise.resolve(false)],
    ["not reached", () => Promise.reject(new Error("offline"))],
  ])("can be asked for again when the server %s", async (_, answer) => {
    create.mockImplementation(answer);
    const draw = await open();
    await press(button(draw()));
    expect(screen.error).toHaveBeenCalledWith(expect.stringContaining("continua neste aparelho"));
    // The account is read again first: the server may have taken it before the line fell.
    expect(retry).toHaveBeenCalledTimes(1);
    expect(button(draw())!.props).toMatchObject({ disabled: false });
    expect(readLocalCareer(null)).toMatchObject({ clubId: "fla", season: 2, round: 7 });
  });

  it.each([
    ["has one from another device", { state: guest, generation: 1 }],
    ["had one that was deleted", { deletedAt: "2026-12-30T10:00:00Z", generation: 2 }],
  ])("gives way when the account now %s", async (_, answer) => {
    screen.load.mockResolvedValue(answer);
    const draw = await open();
    await press(button(draw()));
    expect(create).not.toHaveBeenCalled();
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.error).not.toHaveBeenCalled();
  });

  it("says that a career is too long, instead of blaming the connection", async () => {
    stored.set(GUEST, JSON.stringify({ ...guest, managerName: "A".repeat(340_000) }));
    create.mockResolvedValue(false);
    const draw = await open();
    await press(button(draw()));
    expect(screen.error).toHaveBeenCalledWith(expect.stringContaining("importe a cópia"));
  });

  it("creates nothing while the account cannot be read", async () => {
    screen.load.mockRejectedValue(new Error("offline"));
    const draw = await open();
    await press(button(draw()));
    expect(create).not.toHaveBeenCalled();
    expect(screen.error).toHaveBeenCalledTimes(1);
    expect(button(draw())!.props).toMatchObject({ disabled: false });
  });

  it.each([
    ["there is none", null],
    ["it cannot be opened", { season: 2, round: 7 }],
  ])("is not offered when %s", async (_, save) => {
    if (save) stored.set(GUEST, JSON.stringify(save));
    else stored.delete(GUEST);
    const draw = mount(BringGuestCareer, { create, retry });
    draw();
    await import("@/game/career-migration");
    for (let turn = 0; turn < 20; turn++) await settled();
    expect(draw()).toEqual([]);
  });
});
