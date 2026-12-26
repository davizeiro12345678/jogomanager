import { afterEach, beforeEach, expect, it, vi } from "vitest";

/** One mounted panel: its states keep their place between renders. */
const cells = vi.hoisted(() => ({ list: [] as unknown[], at: 0 }));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => {
    const at = cells.at++;
    if (!(at in cells.list)) cells.list[at] = initial;
    return [cells.list[at], (next: unknown) => (cells.list[at] = next)];
  },
  useEffect: (effect: () => void) => {
    const at = cells.at++;
    if (at in cells.list) return;
    cells.list[at] = true;
    effect();
  },
}));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
const wiped = vi.hoisted(() => ({ ok: true }));
vi.mock("@/lib/local-data-controls", () => ({
  deleteDeviceData: async () => wiped.ok,
  exportLocalData: () => ({}),
}));

import { Button } from "@/components/ui/button";
import { consentMessages } from "@/i18n/consent-messages";
import { ConsentCenter } from "./ConsentCenter";

type Node = { type: unknown; props: Record<string, unknown> };
function draw(): Node[] {
  cells.at = 0;
  const found: Node[] = [];
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object" || !("props" in node)) return;
    found.push(node as Node);
    visit((node as Node).props["children"]);
  };
  visit(ConsentCenter());
  return found;
}
const text = consentMessages("pt-BR");
const status = () => draw().find((node) => node.props["role"] === "status")!.props["children"];
const reload = vi.fn();
let session: Map<string, string>;

beforeEach(() => {
  cells.list = [];
  wiped.ok = true;
  reload.mockClear();
  session = new Map();
  vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal("window", {
    localStorage: { getItem: () => null },
    location: { reload },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => void session.set(key, value),
      removeItem: (key: string) => void session.delete(key),
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

async function deleteEverything() {
  const press = (label: string) =>
    (
      draw().find(
        (node) => node.type === Button && [node.props["children"]].flat().includes(label),
      )!.props["onClick"] as () => unknown
    )();
  const ask = draw().find((node) => node.props["aria-expanded"] !== undefined)!;
  (ask.props["onClick"] as () => unknown)();
  press(text.removeYes);
  await new Promise((resolve) => setTimeout(resolve));
}

it("opens the page again, and only then says that the data is gone", async () => {
  await deleteEverything();
  // What the open page still had in memory could be stored again.
  expect(reload).toHaveBeenCalledTimes(1);
  expect(status()).not.toBe(text.removed);
  cells.list = [];
  draw();
  expect(status()).toBe(text.removed);
  cells.list = [];
  draw();
  expect(status()).not.toBe(text.removed);
});

it("says that something was left when the career could not be deleted", async () => {
  wiped.ok = false;
  await deleteEverything();
  expect(reload).not.toHaveBeenCalled();
  expect(status()).toBe(text.removeFailed);
});
