import type { Plugin, ResolveModulePreloadDependenciesFn } from "vite";

/** Imported modules are evaluated before their host can start a dynamic import.
 * Keep new chunks preloaded, while omitting already-loaded static dependencies
 * from Vite's repeated per-route URL manifests. CSS stays under Vite's ordering.
 *
 * The client entry (src/client.tsx) starts the app with its only dynamic import,
 * and nothing else can run before it. So whatever that import brings is also
 * loaded for every later host, even one that never imports it itself.
 *
 * A file name does not cover its list, so a browser may keep a cached list from an
 * earlier release. That can only cost a round trip: the import itself still fetches
 * whatever is missing. */
export function modulePreloadPlan(): {
  plugin: Plugin;
  resolveDependencies: ResolveModulePreloadDependenciesFn;
} {
  const loadedByHost = new Map<string, Set<string>>();
  return {
    plugin: {
      name: "pfm-module-preload-plan",
      apply: "build",
      applyToEnvironment: (environment) => environment.config.consumer === "client",
      generateBundle: {
        order: "pre",
        handler(_options, bundle) {
          loadedByHost.clear();
          const chunks = Object.values(bundle).filter((output) => output.type === "chunk");
          const withStaticImports = (host: string) => {
            const loaded = new Set<string>();
            const visit = (file: string) => {
              if (loaded.has(file)) return;
              const dependency = bundle[file];
              if (dependency?.type !== "chunk") return;
              loaded.add(file);
              dependency.imports.forEach(visit);
            };
            visit(host);
            return loaded;
          };

          // Only certain with one entry that has one way forward; any other shape
          // keeps the full lists.
          const entries = chunks.filter((chunk) => chunk.isEntry);
          const beforeApp = entries.length === 1 ? withStaticImports(entries[0]!.fileName) : null;
          const starts = new Set(
            [...(beforeApp ?? [])].flatMap((file) => {
              const chunk = bundle[file];
              return chunk?.type === "chunk" ? chunk.dynamicImports : [];
            }),
          );
          const app = starts.size === 1 ? withStaticImports([...starts][0]!) : new Set<string>();

          for (const { fileName } of chunks) {
            const loaded = withStaticImports(fileName);
            if (!beforeApp?.has(fileName)) for (const file of app) loaded.add(file);
            loadedByHost.set(fileName, loaded);
          }
        },
      },
    },
    resolveDependencies(_filename, dependencies, context) {
      if (context.hostType !== "js") return dependencies;
      const loaded = loadedByHost.get(context.hostId);
      return loaded ? dependencies.filter((dependency) => !loaded.has(dependency)) : dependencies;
    },
  };
}
