export type AiErrorKey = "signIn" | "monthLimit" | "busy" | "unavailable" | "failed";

/**
 * Which explanation the player reads. The server sends only a Portuguese
 * sentence, so it is recognised here and written again in the player's
 * language; anything technical becomes the general "failed".
 */
export function aiErrorKey(error: unknown): AiErrorKey {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  if (/unauthorized|\b401\b/i.test(raw)) return "signIn";
  if (/limite de IA deste mês|créditos de IA/i.test(raw)) return "monthLimit";
  if (/limite de uso da IA/i.test(raw)) return "busy";
  if (/IA indisponível|configuração da IA/i.test(raw)) return "unavailable";
  return "failed";
}
