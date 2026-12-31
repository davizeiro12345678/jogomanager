import { afterEach, expect, it, vi } from "vitest";

import { recordCanvas } from "./replay-player";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["video/mp4", "video/mp4"],
  ["video/webm", "video/webm;codecs=vp9"],
])("says what the browser recorded (%s)", async (known, expected) => {
  class Recorder {
    static isTypeSupported = (type: string) => type.startsWith(known);
    onstop = () => undefined;
    readonly mimeType: string;
    constructor(_: unknown, options?: { mimeType: string }) {
      this.mimeType = options?.mimeType ?? known;
    }
    start() {}
    stop() {
      this.onstop();
    }
  }
  vi.stubGlobal("MediaRecorder", Recorder);
  const canvas = { captureStream: () => ({}) } as unknown as HTMLCanvasElement;
  expect((await recordCanvas(canvas).stop()).type).toBe(expected);
});

it("gives what was recorded when the recorder stopped by itself", async () => {
  const recorder = {
    state: "inactive",
    mimeType: "video/webm",
    ondataavailable: (_: { data: Blob }): void => undefined,
    onstop: undefined as (() => void) | undefined,
    start: () => void (recorder.state = "recording"),
    // Like the browser: nothing happens when it is already inactive.
    stop: () => undefined,
  };
  const Recorder = Object.assign(
    function () {
      return recorder;
    },
    { isTypeSupported: () => true },
  );
  vi.stubGlobal("MediaRecorder", Recorder);
  const canvas = { captureStream: () => ({}) } as unknown as HTMLCanvasElement;
  const { stop } = recordCanvas(canvas);
  recorder.state = "inactive";
  recorder.ondataavailable({ data: new Blob(["part"]) });
  recorder.onstop?.();
  const file = await Promise.race([stop(), new Promise((done) => setTimeout(done, 50))]);
  expect(file).toBeInstanceOf(Blob);
  expect(await (file as Blob).text()).toBe("part");
});
