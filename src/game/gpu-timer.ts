interface DisjointTimerQueryWebGL2Ext {
  readonly TIME_ELAPSED_EXT: number;
  readonly GPU_DISJOINT_EXT: number;
}

export interface GpuFrameTimer {
  readonly available: boolean;
  begin(): void;
  end(): void;
  pollMs(): number | null;
  dispose(): void;
}

const MAX_PENDING_QUERIES = 6;

const NOOP_GPU_TIMER: GpuFrameTimer = {
  available: false,
  begin() {},
  end() {},
  pollMs() {
    return null;
  },
  dispose() {},
};

/**
 * Wraps EXT_disjoint_timer_query_webgl2 with bounded in-flight queries and
 * disjoint invalidation. Falls back to a no-op timer when unsupported.
 */
export function createWebGL2GpuTimer(
  gl: Partial<WebGL2RenderingContext> | null | undefined,
): GpuFrameTimer {
  if (
    !gl ||
    typeof gl.getExtension !== "function" ||
    typeof gl.createQuery !== "function" ||
    typeof gl.beginQuery !== "function" ||
    typeof gl.endQuery !== "function" ||
    typeof gl.getQueryParameter !== "function" ||
    typeof gl.deleteQuery !== "function" ||
    typeof gl.getParameter !== "function"
  ) {
    return NOOP_GPU_TIMER;
  }

  const ext = gl.getExtension(
    "EXT_disjoint_timer_query_webgl2",
  ) as DisjointTimerQueryWebGL2Ext | null;
  if (
    !ext ||
    typeof ext.TIME_ELAPSED_EXT !== "number" ||
    typeof ext.GPU_DISJOINT_EXT !== "number"
  ) {
    return NOOP_GPU_TIMER;
  }

  const QUERY_RESULT_AVAILABLE = gl.QUERY_RESULT_AVAILABLE ?? 0x8867;
  const QUERY_RESULT = gl.QUERY_RESULT ?? 0x8866;
  const pending: WebGLQuery[] = [];
  let activeQuery: WebGLQuery | null = null;
  let disposed = false;

  const clearPending = () => {
    while (pending.length > 0) {
      const q = pending.shift();
      if (q) gl.deleteQuery!(q);
    }
  };

  return {
    available: true,
    begin() {
      if (
        disposed ||
        activeQuery !== null ||
        gl.isContextLost?.() ||
        (gl.getQuery && gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY!))
      )
        return;
      if (pending.length >= MAX_PENDING_QUERIES) {
        const dropped = pending.shift();
        if (dropped) gl.deleteQuery!(dropped);
      }
      const query = gl.createQuery!();
      if (!query) return;
      activeQuery = query;
      gl.beginQuery!(ext.TIME_ELAPSED_EXT, query);
    },
    end() {
      if (disposed || activeQuery === null) return;
      if (!gl.isContextLost?.()) gl.endQuery!(ext.TIME_ELAPSED_EXT);
      pending.push(activeQuery);
      activeQuery = null;
    },
    pollMs() {
      if (disposed || pending.length === 0) return null;
      const disjoint = Boolean(gl.getParameter!(ext.GPU_DISJOINT_EXT));
      if (disjoint) {
        clearPending();
        return null;
      }
      let latestMs: number | null = null;
      while (pending.length > 0) {
        const head = pending[0]!;
        const ready = Boolean(gl.getQueryParameter!(head, QUERY_RESULT_AVAILABLE));
        if (!ready) break;
        pending.shift();
        const ns = Number(gl.getQueryParameter!(head, QUERY_RESULT));
        gl.deleteQuery!(head);
        const ms = ns / 1_000_000;
        if (Number.isFinite(ms) && ms >= 0 && ms < 1000) {
          latestMs = ms;
        }
      }
      return latestMs;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (activeQuery !== null) {
        try {
          if (!gl.isContextLost?.()) gl.endQuery!(ext.TIME_ELAPSED_EXT);
        } catch {
          // Context may already be lost.
        }
        gl.deleteQuery!(activeQuery);
        activeQuery = null;
      }
      clearPending();
    },
  };
}
