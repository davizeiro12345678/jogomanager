import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CUTSCENES } from "@/content/cutscenes";
import { FELIPE_VOICE_ID, MARIANNE_VOICE_ID } from "@/game/narration-voice";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (value: unknown) => value;
    const builder = {
      middleware: () => builder,
      validator: (next: typeof validate) => {
        validate = next;
        return builder;
      },
      handler: (handle: (args: { data: unknown }) => unknown) => (args: { data: unknown }) =>
        handle({ data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
const reserve = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/lib/ai-budget.server", () => ({ reserveAiBudget: reserve }));
const request = vi.fn<typeof fetch>();
const sentBody = (call: number) => JSON.parse(String(request.mock.calls[call]?.[1]?.body));
beforeEach(() => {
  reserve.mockReset().mockResolvedValue(true);
  vi.stubEnv("ELEVENLABS_API_KEY", "test-only-voice-key");
  request.mockReset();
  vi.stubGlobal("fetch", request);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("bounded match voice generation", () => {
  it("uses narrator delivery for a goal, strips user audio tags and bounds the provider request", async () => {
    request.mockResolvedValue(new Response(new Uint8Array([1, 2])));
    const { narrateEvent } = await import("./tts.functions");
    expect(
      await narrateEvent({
        data: { lang: "pt", event: "goal", team: "[whispers] Clube", variant: 0 },
      }),
    ).toEqual({ ok: true, audio: "AQI=" });
    const [url, options] = request.mock.calls[0]!;
    const body = JSON.parse(String(options?.body));
    expect(String(url)).toContain("/text-to-dialogue/stream");
    expect(body.inputs[0].voice_id).toBe(FELIPE_VOICE_ID);
    expect(body.inputs[0].text).toMatch(/^\[excited\] /);
    expect(body.inputs[0].text).not.toContain("[whispers]");
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(Object.keys(body.settings).sort()).toEqual(["similarity_boost", "stability"]);
  });

  it("keeps model tags out of legacy fallback speech", async () => {
    request
      .mockResolvedValueOnce(new Response("unavailable", { status: 404 }))
      .mockResolvedValueOnce(new Response("unavailable", { status: 404 }))
      .mockResolvedValue(new Response(new Uint8Array([1, 2])));
    const { narrateEvent } = await import("./tts.functions");
    expect(
      await narrateEvent({ data: { lang: "pt", event: "goal", team: "Clube" } }),
    ).toMatchObject({ ok: true });
    const body = JSON.parse(String(request.mock.calls.at(-1)?.[1]?.body));
    expect(body.model_id).toBe("eleven_flash_v2_5");
    expect(body.text).not.toContain("[excited]");
  });

  it("returns the local fallback on provider failure without logging provider bodies", async () => {
    request.mockResolvedValue(new Response("private provider diagnostics", { status: 503 }));
    const { narrateEvent } = await import("./tts.functions");
    expect(await narrateEvent({ data: { lang: "pt", event: "shot", team: "Clube" } })).toEqual({
      ok: false,
      reason: "error",
    });
    expect(request).toHaveBeenCalledTimes(1);
    expect(console.error).not.toHaveBeenCalledWith(expect.stringContaining("private provider"));
  });
});

describe("cutscene voice generation", () => {
  const spoken = (): Response => new Response(new Uint8Array([1, 2]));
  const refereeLine = () => {
    for (const [scene, { lines }] of Object.entries(CUTSCENES)) {
      const line = lines.findIndex(({ who }) => who === "referee" || who === "president");
      if (line >= 0) return { scene, line };
    }
    throw new Error("No cutscene uses the Marianne voice");
  };

  it("sends the words closest to the current line as continuity context", async () => {
    request.mockResolvedValue(spoken());
    const { narrateScene } = await import("./tts.functions");
    const [scene, script] = Object.entries(CUTSCENES).find(([, { lines }]) => lines.length >= 3)!;
    const before = `${"começo distante ".repeat(12)}fim da fala anterior`;
    const after = `início da próxima fala ${"final distante ".repeat(12)}`;
    const original = [...script.lines];
    script.lines[0] = { ...original[0]!, text: before };
    script.lines[2] = { ...original[2]!, text: after };
    try {
      await narrateScene({ data: { scene, line: 1 } });
    } finally {
      script.lines.splice(0, original.length, ...original);
    }
    expect(sentBody(0).previous_text).toBe(before.slice(-100));
    expect(sentBody(0).future_text).toBe(after.slice(0, 100));
  });

  it("reserves budget again before a second voice when the first request got no answer", async () => {
    request.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    request.mockResolvedValue(spoken());
    const { narrateScene } = await import("./tts.functions");
    expect(await narrateScene({ data: refereeLine() })).toMatchObject({ ok: true });
    expect(sentBody(0).inputs[0].voice_id).toBe(MARIANNE_VOICE_ID);
    expect(sentBody(1).inputs[0].voice_id).toBe(FELIPE_VOICE_ID);
    expect(reserve).toHaveBeenCalledTimes(2);
  });

  it("keeps the local voice when the budget cannot cover that second request", async () => {
    reserve.mockResolvedValueOnce(true).mockResolvedValue(false);
    request.mockResolvedValue(new Response(null, { status: 503 }));
    const { narrateScene } = await import("./tts.functions");
    expect(await narrateScene({ data: refereeLine() })).toEqual({ ok: false, reason: "error" });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not spend budget twice when the plan refuses the first voice", async () => {
    request.mockResolvedValueOnce(new Response(null, { status: 402 }));
    request.mockResolvedValue(spoken());
    const { narrateScene } = await import("./tts.functions");
    expect(await narrateScene({ data: refereeLine() })).toMatchObject({ ok: true });
    expect(request).toHaveBeenCalledTimes(2);
    expect(reserve).toHaveBeenCalledTimes(1);
  });
});
