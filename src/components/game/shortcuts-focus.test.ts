import { expect, it, vi } from "vitest";

import { mount } from "./mounted.testing";

vi.mock("react", async (original) =>
  (await import("./mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ t: (key: string) => key }) }));

import { DialogContent } from "@/components/ui/dialog";
import { ShortcutsDialog } from "./ShortcutsDialog";

it("gives the focus back to where it was before the shortcuts opened", () => {
  const page = { activeElement: null as unknown };
  const item = { focus: () => void (page.activeElement = item) };
  vi.stubGlobal("document", page);
  vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });
  const draw = mount((ShortcutsDialog as unknown as { type: unknown }).type, { quick: true });
  const content = draw().find((node) => node.type === DialogContent)!.props as Record<
    "onOpenAutoFocus" | "onCloseAutoFocus",
    ((event: { preventDefault: () => void }) => void) | undefined
  >;

  item.focus();
  content.onOpenAutoFocus?.({ preventDefault: () => undefined });
  // The dialog had the focus and is gone. Radix looks for a trigger only when nobody answers.
  page.activeElement = null;
  const preventDefault = vi.fn();
  content.onCloseAutoFocus?.({ preventDefault });
  expect(page.activeElement).toBe(item);
  expect(preventDefault).toHaveBeenCalled();
});
