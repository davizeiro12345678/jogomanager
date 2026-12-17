import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import type { Plugin } from "vite";

// Keep the library's version check and per-device lookup. Only the requested
// GPU family is transferred, without sending the renderer name to a CDN.
export function gpuBenchmarks(): Plugin {
  const library = createRequire(import.meta.url).resolve("detect-gpu");
  const directory = path.join(path.dirname(library), "benchmarks");
  const files = readdirSync(directory).filter((name) => /^[md]-[\w-]+\.json$/.test(name));
  return {
    name: "pfm-local-gpu-benchmarks",
    applyToEnvironment: (env) => env.config.consumer === "client",
    configureServer(server) {
      server.middlewares.use("/gpu-tables", (req, res, next) => {
        const name = req.url?.slice(1).split("?")[0];
        if (!name || !files.includes(name)) return next();
        res.setHeader("Content-Type", "application/json");
        res.end(readFileSync(path.join(directory, name)));
      });
    },
    generateBundle() {
      for (const name of files) {
        this.emitFile({
          type: "asset",
          fileName: `gpu-tables/${name}`,
          source: readFileSync(path.join(directory, name)),
        });
      }
    },
  };
}
