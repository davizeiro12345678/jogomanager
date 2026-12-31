import { beforeEach, expect, it, vi } from "vitest";

const now = vi.hoisted(() => ({
  lang: "pt-BR",
  plan: null as object | null,
  portal: vi.fn(),
  went: vi.fn(),
}));

vi.mock("react", async (original) =>
  (await import("@/components/game/mounted.testing")).mountedReact(await original()),
);
vi.mock("@/i18n/context", () => ({ useT: () => ({ lang: now.lang }) }));
vi.mock("@/hooks/useSubscription", async (original) => ({
  ...(await original<typeof import("@/hooks/useSubscription")>()),
  useSubscription: () => ({ data: now.plan }),
}));
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<typeof import("@tanstack/react-start")>()),
  useServerFn: () => now.portal,
}));
vi.mock("@/utils/payments.functions", () => ({ createPortalSession: () => undefined }));
vi.mock("@/lib/silent-errors", () => ({ reportSilent: vi.fn() }));

import { mount, press, settled, textOf } from "@/components/game/mounted.testing";
import { Button } from "@/components/ui/button";
import { ManageSubscription } from "./ManageSubscription";

const plan = { status: "active", current_period_end: null };
const show = (props: { apart?: boolean } = {}) => {
  const draw = mount((given: { apart?: boolean }) => ManageSubscription(given) ?? [], props);
  const manage = async () => {
    press(draw().find((node) => node.type === Button));
    await settled();
  };
  return { draw, manage, words: () => draw().map(textOf).join("\n") };
};

beforeEach(() => {
  Object.assign(now, { lang: "pt-BR", plan });
  now.portal.mockReset().mockResolvedValue({ url: "https://billing.stripe.test/s" });
  now.went.mockReset();
  vi.stubGlobal("window", { location: { origin: "https://jogo.test", assign: now.went } });
  return () => vi.unstubAllGlobals();
});

it("is there only for whoever has a running pass", () => {
  expect(show().words()).toContain("Gerenciar assinatura");
  now.plan = null;
  expect(show().draw()).toEqual([]);
  now.plan = { status: "past_due", current_period_end: null };
  expect(show().draw()).toEqual([]);
});

it("opens the page of the subscription and comes back to the purchases", async () => {
  await show().manage();
  expect(now.portal).toHaveBeenCalledWith({ data: { returnUrl: "https://jogo.test/compras" } });
  expect(now.went).toHaveBeenCalledWith("https://billing.stripe.test/s");
});

it("does not leave a running match: the page opens apart", async () => {
  const { draw, manage } = show({ apart: true });
  await manage();
  expect(now.went).not.toHaveBeenCalled();
  expect(draw().find((node) => node.type === "a")!.props).toMatchObject({
    href: "https://billing.stripe.test/s",
    target: "_blank",
  });
});

it.each([
  ["pt-BR", "Nada mudou no seu passe."],
  ["en", "Nothing changed in your pass."],
  ["es", "Nada cambió en tu pase."],
])("says so in %s when Stripe refuses, without its technical words", async (lang, says) => {
  now.lang = lang;
  now.portal.mockResolvedValue({ error: "No configuration provided (invalid_request_error)" });
  const { manage, words } = show();
  await manage();
  expect(words()).toContain(says);
  expect(words()).not.toContain("invalid_request_error");
  expect(now.went).not.toHaveBeenCalled();
});
