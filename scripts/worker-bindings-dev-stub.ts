import type { Plugin } from "vite";

const WORKER_BINDINGS = "cloudflare:workers";
const EMPTY_BINDINGS = "\0pfm-empty-worker-bindings";

/**
 * Vite's development client resolves every import before it drops branches
 * guarded by `import.meta.env.SSR`. Any screen whose server functions mention
 * the Worker bindings (transfers, training, athlete career, checkout) then
 * failed with a full-page error overlay during `npm run dev`.
 *
 * The browser never receives bindings, so development resolves the specifier to
 * an empty record there. Server environments and production builds are untouched.
 */
export function workerBindingsDevStub(): Plugin {
  return {
    name: "pfm-worker-bindings-dev-stub",
    apply: "serve",
    enforce: "pre",
    resolveId(source) {
      if (source !== WORKER_BINDINGS || this.environment.name !== "client") return null;
      return EMPTY_BINDINGS;
    },
    load(id) {
      return id === EMPTY_BINDINGS ? "export const env = {};" : null;
    },
  };
}
