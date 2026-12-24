import { describe, expect, it, vi } from "vitest";
import { createWebGL2GpuTimer } from "./gpu-timer";

describe("createWebGL2GpuTimer", () => {
  it("returns a safe no-op timer when EXT_disjoint_timer_query_webgl2 is absent", () => {
    const timer = createWebGL2GpuTimer({
      getExtension: () => null,
      createQuery: vi.fn(),
      beginQuery: vi.fn(),
      endQuery: vi.fn(),
      getQueryParameter: vi.fn(),
      deleteQuery: vi.fn(),
      getParameter: vi.fn(),
    });
    expect(timer.available).toBe(false);
    timer.begin();
    timer.end();
    expect(timer.pollMs()).toBeNull();
    timer.dispose();
  });

  it("converts valid nanosecond GPU query results to milliseconds and discards disjoint batches", () => {
    const queries = [{ id: 1 }, { id: 2 }] as unknown as WebGLQuery[];
    let disjoint = false;
    let available = true;
    let ns = 4_250_000;
    const deleted: unknown[] = [];

    const timer = createWebGL2GpuTimer({
      QUERY_RESULT_AVAILABLE: 0x8867,
      QUERY_RESULT: 0x8866,
      getExtension: (name: string) =>
        name === "EXT_disjoint_timer_query_webgl2"
          ? { TIME_ELAPSED_EXT: 0x88bf, GPU_DISJOINT_EXT: 0x8fbb }
          : null,
      createQuery: () => queries.shift() ?? null,
      beginQuery: vi.fn(),
      endQuery: vi.fn(),
      getParameter: () => disjoint,
      getQueryParameter: (_q: WebGLQuery, pname: number) => (pname === 0x8867 ? available : ns),
      deleteQuery: (q: WebGLQuery | null) => {
        deleted.push(q);
      },
    } as unknown as Partial<WebGL2RenderingContext>);

    expect(timer.available).toBe(true);
    timer.begin();
    timer.end();
    expect(timer.pollMs()).toBeCloseTo(4.25, 4);
    expect(deleted).toHaveLength(1);

    disjoint = true;
    available = true;
    ns = 9_000_000;
    timer.begin();
    timer.end();
    expect(timer.pollMs()).toBeNull();
    expect(deleted).toHaveLength(2);
    timer.dispose();
  });
});
