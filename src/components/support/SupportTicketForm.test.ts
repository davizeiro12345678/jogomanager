import { act, createElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { installTestDom, mountScreen, type TestNode } from "@/features/multiplayer/test-dom";

const mocks = vi.hoisted(() => ({ lang: "pt-BR", userId: "ana" }));
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/hooks/useAuthUserId", () => ({ useAuthUserId: () => mocks.userId }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: mocks.lang }) }));
vi.mock("@/lib/support.functions", () => ({ submitSupportTicket: {} }));
vi.mock("@/lib/moderation-review.functions", () => ({ openModerationCaseFromReport: {} }));
const { page } = installTestDom();
import { SupportTicketForm } from "./SupportTicketForm";

const room = "45fd1d08-4f81-44bc-9072-1e35ce9d1d94";
const field = (container: TestNode, name: string) =>
  container.all((node) => node.nodeName === name)[0]!.props as unknown as {
    value: string;
    onChange: (event: unknown) => void;
  };

beforeEach(() => {
  mocks.lang = "pt-BR";
  mocks.userId = "ana";
  page.location.search = `?reportRoom=${room}`;
});

it("writes the report in the reader's language without touching what they wrote", async () => {
  const { container, show, unmount } = await mountScreen(createElement(SupportTicketForm));
  const subject = () => field(container, "INPUT").value;
  const message = () => field(container, "TEXTAREA").value;
  expect(subject()).toBe("Denúncia de comportamento no multiplayer");

  mocks.lang = "en";
  await show(createElement(SupportTicketForm));
  expect(subject()).toBe("Multiplayer behavior report");
  expect(message()).toContain(`Room: ${room}`);

  const written = `Room: ${room}. He insulted me at 60 minutes.`;
  await act(async () => field(container, "TEXTAREA").onChange({ target: { value: written } }));
  mocks.lang = "es";
  await show(createElement(SupportTicketForm));
  expect(subject()).toBe("Denuncia de comportamiento en el multijugador");
  expect(message()).toBe(written);

  // Another account starts from a clean report.
  mocks.userId = "bia";
  await show(createElement(SupportTicketForm));
  expect(message()).toContain(`Sala: ${room}`);
  expect(message()).not.toContain("insulted");
  await unmount();
});
