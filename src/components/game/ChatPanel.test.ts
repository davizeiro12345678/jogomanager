import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useCareer", () => ({ useSignedIn: () => false }));
vi.mock("@/lib/chat.functions", () => ({ sendChatMessage: vi.fn() }));
vi.mock("@/lib/community.functions", () => ({ reportChatMessage: vi.fn() }));
vi.mock("@/components/ui/button", () => ({ Button: () => null }));
vi.mock("@/components/ui/textarea", () => ({ Textarea: () => null }));
vi.mock("./screen-kit", () => ({
  EmptyState: () => null,
  ErrorPanel: () => null,
  SkeletonRows: () => null,
}));

import { chatPanelMessages } from "@/i18n/chat-panel-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { ChatPanel } from "./ChatPanel";

const { chatSendFailureMessage } = ChatPanel as typeof ChatPanel & {
  chatSendFailureMessage: (
    result: {
      ok: false;
      reason: "blocked" | "muted" | "rate_limited" | "invalid_length" | "error";
      message?: string;
      until?: string | null;
    } | null,
    lang: Lang,
  ) => string;
};

describe("ChatPanel feedback contracts", () => {
  it("describes connection lifecycle without claiming durable delivery", () => {
    const words = chatPanelMessages("pt-BR");
    expect(words.connecting).toBe("Conectando ao chat…");
    expect(words.disconnected).toBe("A conexão do chat caiu. Tente reconectar.");
    expect(words.connected).toBe("Chat conectado.");
  });

  it.each([
    [null, "Não foi possível enviar a mensagem."],
    [{ ok: false, reason: "rate_limited" }, "Calma! Você está enviando mensagens rápido demais."],
    [{ ok: false, reason: "invalid_length" }, "A mensagem precisa ter entre 1 e 500 caracteres."],
    [
      { ok: false, reason: "blocked", message: "Mensagem bloqueada pela moderação." },
      "Mensagem bloqueada pela moderação.",
    ],
    [
      { ok: false, reason: "muted", message: "Você está silenciado no chat." },
      "Você está silenciado no chat.",
    ],
    [{ ok: false, reason: "error" }, "Não foi possível enviar a mensagem."],
  ] as const)("maps send result %j to safe feedback", (result, expected) => {
    expect(chatSendFailureMessage(result, "pt-BR")).toBe(expected);
  });

  it("answers in the reader's language when the server writes in Portuguese", () => {
    const muted = { ok: false, reason: "muted", message: "Você está silenciado no chat." } as const;
    expect(chatSendFailureMessage(muted, "en")).toBe("You are muted in the chat for a while.");
    expect(chatSendFailureMessage(muted, "es")).toBe("Estás silenciado en el chat por un tiempo.");
  });

  it("does not call a block without end a mute for a while", () => {
    const banned = { ok: false, reason: "muted", until: null } as const;
    for (const lang of ["pt-BR", "en", "es"] as const)
      expect(chatSendFailureMessage(banned, lang)).toBe(chatPanelMessages(lang).banned);
    const later = { ...banned, until: "2026-12-25T00:00:00.000Z" };
    expect(chatSendFailureMessage(later, "en")).toBe("You are muted in the chat for a while.");
  });
});
