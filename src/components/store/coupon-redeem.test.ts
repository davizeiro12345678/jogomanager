import { expect, it, vi } from "vitest";

const sent = vi.hoisted(() => vi.fn(async () => ({ ok: false, message: "" })));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: "pt-BR" }) }));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => sent,
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { mount } from "@/components/game/mounted.testing";
import { CouponRedeem } from "./CouponRedeem";

it.each([
  ["clássico", "CLASSICO"],
  ["Várzea ", "VARZEA"],
  ["gol-10", "GOL10"],
])("sends the coupon typed as %s without what the server refuses", async (typed, code) => {
  const draw = mount(CouponRedeem, { onRedeemed: () => undefined });
  const field = draw().find((node) => node.props["maxLength"] === 24)!;
  (field.props["onChange"] as (event: unknown) => void)({ target: { value: typed } });
  const form = draw().find((node) => node.type === "form")!;
  await (form.props["onSubmit"] as (event: unknown) => Promise<void>)({ preventDefault() {} });
  expect(sent).toHaveBeenLastCalledWith({ data: { code } });
});
