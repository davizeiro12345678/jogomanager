import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { aiErrorKey } from "./ai-error";

const server = ["./ai.server.ts", "./ai.functions.ts"]
  .map((file) => readFileSync(new URL(file, import.meta.url), "utf8"))
  .join("\n");

describe("AI error explanations", () => {
  it.each([
    ["O limite de IA deste mês foi atingido. Volte no mês que vem.", "monthLimit"],
    ["Créditos de IA esgotados. Fale com o administrador do jogo.", "monthLimit"],
    ["Limite de uso da IA atingido, tente em instantes.", "busy"],
    ["IA indisponível no momento. Tente novamente mais tarde.", "unavailable"],
    ["A configuração da IA está incompleta. Tente novamente mais tarde.", "unavailable"],
    ["A IA não conseguiu responder agora. Tente novamente.", "failed"],
  ])("recognises a sentence the server really sends: %s", (sentence, key) => {
    expect(server).toContain(sentence);
    expect(aiErrorKey(new Error(sentence))).toBe(key);
  });

  it("asks for a sign-in when the session is missing", () => {
    expect(aiErrorKey(new Error("Unauthorized: No authorization header provided"))).toBe("signIn");
    expect(aiErrorKey("401")).toBe("signIn");
  });

  it("never shows technical detail", () => {
    expect(aiErrorKey(new Error('[{"code":"unrecognized_keys","keys":["titular"]}]'))).toBe(
      "failed",
    );
    expect(aiErrorKey(undefined)).toBe("failed");
  });
});
