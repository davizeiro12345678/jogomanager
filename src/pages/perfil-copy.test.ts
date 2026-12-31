import { beforeEach, expect, it, vi } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";

const now = vi.hoisted(() => ({ career: null as unknown, signedIn: false, kept: vi.fn() }));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@/hooks/useCareer", () => ({
  useCareer: () => ({
    career: now.career,
    settling: null,
    signedIn: now.signedIn,
    isLoading: false,
    status: "ready",
    update: now.kept,
  }),
}));

import { mount, press, settled, textOf } from "@/components/game/mounted.testing";
import { exportCareerFile } from "@/game/contracts/career-transfer";
import { Perfil } from "./perfil";

const base = initCareer("bra", "fla", "Ana");
const ahead: CareerState = { ...base, round: 9 };

/** Picks a file in the profile and waits until it was read. */
async function pick(career: CareerState) {
  const draw = mount(Perfil, {});
  const input = draw().find((node) => node.type === "input" && node.props["type"] === "file")!;
  const file = { text: async () => exportCareerFile(career) };
  const target = { files: [file], value: "x" };
  await (input.props["onChange"] as (event: unknown) => Promise<void>)({ target });
  draw();
  const button = (text: string) => draw().find((n) => n.props["onClick"] && textOf(n) === text);
  return { draw, button, page: () => draw().map(textOf).join("\n") };
}

beforeEach(() => {
  now.kept.mockReset().mockReturnValue(true);
  Object.assign(now, { career: ahead, signedIn: false });
});

it("asks before a copy takes the place of the open career", async () => {
  const { button, page } = await pick({ ...base, managerName: "Bia", round: 3 });
  expect(page()).toContain("Trocar a carreira aberta por esta cópia?");
  expect(page()).toContain("Bia, Flamengo. Temporada 1, rodada 3.");
  expect(now.kept).not.toHaveBeenCalled();
  press(button("Ficar com a atual"));
  expect(page()).not.toContain("Trocar a carreira aberta");
  expect(now.kept).not.toHaveBeenCalled();
});

it("names the club of today, not the one the coach founded and left", async () => {
  const createdClub = { id: "meu", name: "Meu Time" } as unknown as CareerState["createdClub"];
  const { page } = await pick({ ...base, createdClub, round: 3 } as CareerState);
  expect(page()).toContain("Flamengo. Temporada 1, rodada 3.");
});

it("opens the copy after the yes", async () => {
  const { button } = await pick({ ...base, managerName: "Bia" });
  press(button("Trocar pela cópia"));
  await vi.waitFor(() => expect(now.kept).toHaveBeenCalledOnce());
  expect(now.kept.mock.calls[0]![0]).toMatchObject({ managerName: "Bia" });
});

it("does not pretend to open a copy that the account would undo", async () => {
  now.signedIn = true;
  const { draw, page } = await pick({ ...base, round: 2 });
  await settled();
  expect(page()).not.toContain("Trocar a carreira aberta");
  expect(draw().some((node) => node.props["name"] === "importOld")).toBe(true);
  expect(now.kept).not.toHaveBeenCalled();
});
