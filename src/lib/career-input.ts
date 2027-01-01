import { z } from "zod";

// Normalize manager names without letting control characters reach persisted data.
const normalizePublicText = (value: string) =>
  [...value.normalize("NFKC")]
    .map((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 ? " " : char;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
const hasVisibleText = (value: string) => /[\p{L}\p{N}]/u.test(value);

// Career JSON is untrusted even for authenticated users: bound its size and
// depth and reject dangerous object keys before the Zod schema passes it on.
const MAX_CAREER_CHARS = 2_000_000;

function assertUntrustedJson(value: unknown): void {
  let count = 0;
  let characters = 0;
  const seen = new WeakSet<object>();
  const addChars = (text: string): void => {
    characters += text.length;
    if (characters > MAX_CAREER_CHARS) throw new Error("Carreira excede os limites permitidos.");
  };
  const visit = (node: unknown, depth: number): void => {
    if (++count > 100_000 || depth > 48) throw new Error("Carreira excede os limites permitidos.");
    if (node === null || typeof node === "boolean") return;
    if (typeof node === "string") {
      addChars(node);
      return;
    }
    if (typeof node === "number" && Number.isFinite(node)) return;
    if (typeof node !== "object" || seen.has(node)) throw new Error("JSON de carreira inválido.");
    seen.add(node);
    if (Array.isArray(node)) {
      if (node.length > 5000) throw new Error("Carreira excede os limites permitidos.");
      node.forEach((child) => visit(child, depth + 1));
    } else {
      const keys = Object.keys(node);
      if (keys.length > 1000) throw new Error("Carreira excede os limites permitidos.");
      for (const key of keys) {
        if (key === "__proto__" || key === "prototype" || key === "constructor")
          throw new Error("JSON de carreira inválido.");
        addChars(key);
        visit((node as Record<string, unknown>)[key], depth + 1);
      }
    }
  };
  visit(value, 0);
}

const ExpectedGeneration = z.number().int().positive().nullable().optional();

const CareerInput = z.object({
  state: z
    .object({
      leagueId: z.string().min(1).max(80),
      clubId: z.string().min(1).max(80),
      managerName: z
        .string()
        .transform(normalizePublicText)
        .pipe(z.string().min(1).max(80))
        .refine(hasVisibleText),
      season: z.number().int().min(1).max(100),
      round: z.number().int().min(1).max(1000),
      matchRulesRevision: z.union([z.literal(1), z.literal(2)]).optional(),
      fixtures: z.array(z.unknown()).max(5000),
      results: z.array(z.unknown()).max(5000),
    })
    .passthrough(),
});

export function parseCareerInput(input: unknown) {
  assertUntrustedJson(input);
  const parsed = CareerInput.parse(input);
  // Free play may have any money, squad or rules: it stays on the device.
  if (Object.hasOwn(parsed.state, "sandbox"))
    throw new Error("Carreira de jogo livre não vai para a nuvem.");
  return parsed;
}

const CareerOwner = z.object({ expectedOwnerId: z.string().uuid() });

export function parseCareerOwner(input: unknown) {
  return CareerOwner.parse(input);
}

const CareerSave = CareerOwner.extend({ expectedGeneration: ExpectedGeneration });

export function parseCareerSaveRequest(input: unknown) {
  return { ...parseCareerInput(input), ...CareerSave.parse(input) };
}

const CareerCreate = CareerOwner.extend({ expectedGeneration: ExpectedGeneration });

export function parseCareerCreateRequest(input: unknown) {
  return { ...parseCareerInput(input), ...CareerCreate.parse(input) };
}
