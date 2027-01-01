// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadEnv, type ConfigEnv } from "vite";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";
import { imagetools } from "vite-imagetools";
import { protectThreeSourceTags } from "./scripts/r3f-source-compat.ts";
import { rapierWasmAsset } from "./scripts/rapier-wasm-asset.ts";
import { bundleModuleAudit } from "./scripts/bundle-module-audit.ts";
import { postfxLookupAssets } from "./scripts/postfx-lookup-assets.ts";
import { translatedWordsAsset } from "./scripts/translated-words-asset.ts";
import { gpuBenchmarks } from "./scripts/gpu-benchmarks.ts";
import { localStudioQaTextures } from "./scripts/local-studio-qa-textures.ts";
import { modulePreloadPlan } from "./scripts/module-preload-plan.ts";
import { compactShaderSource } from "./scripts/compact-shader-source.ts";
import { workerBindingsDevStub } from "./scripts/worker-bindings-dev-stub.ts";
import { resolveBuildCommit } from "./src/lib/release-identity.ts";
import { resolveDevAllowedHosts } from "./src/lib/dev-allowed-hosts.ts";

// Load non-VITE_ env vars into process.env for server routes (email, webhooks).
// These are NOT injected into the client bundle.
const serverEnv = loadEnv(process.env["NODE_ENV"] ?? "development", process.cwd(), "");
Object.assign(process.env, serverEnv);

let gitCommit: string | null = null;
let dirtyCheckout = false;
try {
  const revision = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: import.meta.dirname,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  const changes = execFileSync("git", ["status", "--porcelain", "--untracked-files=normal"], {
    cwd: import.meta.dirname,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
  gitCommit = revision;
  dirtyCheckout = changes.length > 0;
} catch {
  // Source archives may provide PFM_BUILD_SHA explicitly; unidentified local builds stay null.
}
const buildCommit = resolveBuildCommit(process.env["PFM_BUILD_SHA"], gitCommit, dirtyCheckout);

// @lovable.dev/mcp-js currently compares Vite's slash-normalized `config.root`
// with a native Windows path and rejects `src/routes` before the dev server can
// start. The generated MCP routes are committed, so Windows can safely reuse
// them; Linux CI and Lovable still regenerate by default. Set the opt-in only
// while validating a future plugin version on Windows.
const enableMcpRouteGenerator =
  process.platform !== "win32" || process.env["PFM_ENABLE_MCP_GENERATOR"] === "1";
const stagingBuild = process.env["PFM_CLOUDFLARE_STAGING_BUILD"] === "1";
const verificationOutput = stagingBuild
  ? ".cloudflare/staging"
  : process.env["PFM_ATHLETE_PHYSICS_VERIFY"] === "1"
    ? "verification/athlete-physics-2026-10-03/production"
    : process.env["PFM_REALISM_VERIFY"] === "1"
      ? "verification/realism-2026-10-02/production"
      : process.env["PFM_ATHLETE_PREMIUM_VERIFY"] === "1"
        ? "verification/athlete-premium-2026-10-02/production"
        : process.env["PFM_PLAYER_IDENTITY_VERIFY"] === "1"
          ? "verification/player-identity-2026-10-02/production"
          : process.env["PFM_SIMULATION_VERIFY"] === "1"
            ? "verification/simulation-2026-10-02/production"
            : process.env["PFM_CINEMATIC_ROUND2_VERIFY"] === "1"
              ? "verification/cutscenes-round2-2026-10-02/production"
              : process.env["PFM_CINEMATIC_VERIFY"] === "1"
                ? "verification/cutscenes-2026-10-02/production"
                : process.env["PFM_MATCHDAY_VERIFY"] === "1"
                  ? "verification/matchday-upgrade-2026-10-02/production"
                  : process.env["PFM_CLOUDFLARE_BUILD"] === "1"
                    ? ".cloudflare/production"
                    : process.env["PFM_VISUAL_VERIFY"] === "1"
                      ? "verification/visual-2026-10-02/production"
                      : process.env["PFM_GRAPHICS_VERIFY"] === "1"
                        ? "verification/graphics-2026-09-30/production"
                        : null;

const preloadPlan = modulePreloadPlan();
const projectConfig = defineConfig({
  nitro: {
    preset: "cloudflare-module",
    ...(verificationOutput
      ? { output: { dir: path.resolve(import.meta.dirname, verificationOutput) } }
      : {}),
    cloudflare: {
      nodeCompat: true,
      deployConfig: true,
      // Nitro accepts Wrangler settings; the Lovable wrapper's narrower type
      // only declares nodeCompat and deployConfig. Keep the supported settings.
      ...{
        wrangler: {
          name: stagingBuild ? "jogomanager-web-staging" : "jogomanager-web",
          compatibility_date: "2026-11-11",
          workers_dev: !stagingBuild,
          keep_vars: !stagingBuild,
          ...(stagingBuild ? { preview_urls: false, routes: [] } : {}),
          observability: {
            enabled: true,
            redact_query_string: true,
            logs: { enabled: true, head_sampling_rate: 1, invocation_logs: true },
            traces: { enabled: true, head_sampling_rate: 0.05 },
          },
          // Keep Worker Previews isolated from the production D1 database.
          ...(!stagingBuild
            ? {
                previews: {
                  // This flag is scoped to isolated Workers Previews. The top-level
                  // production Worker never receives it by default.
                  vars: { PUBLIC_HTML_EDGE_CACHE_ENABLED: "1" },
                  d1_databases: [
                    {
                      binding: "SPORTS_DB",
                      database_name: "jogomanager-preview",
                      database_id: "63ba0032-507e-4efc-9f8f-54f4b1b00830",
                    },
                  ],
                },
              }
            : {}),
        },
      },
    },
  },
  vite: {
    define: { __JOGOMANAGER_BUILD_COMMIT__: JSON.stringify(buildCommit) },
    // Native Workers bindings resolve only in the server runtime. The Node dev
    // scanner must not pre-bundle them or restart hydration on demand.
    optimizeDeps: { exclude: ["cloudflare:workers"] },
    build: {
      modulePreload: { resolveDependencies: preloadPlan.resolveDependencies },
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                // Pure helpers already used by every route share one transport.
                // Avoid tiny shared chunks without importing gameplay or UI.
                name: "browser-shared-data",
                test: /[\\/]src[\\/](?:lib[\\/](?:seo|public-route-paths|league-faq|league-labels|consent|auth-next)|i18n[\\/](?:bootstrap-messages|locale-identifiers))\.ts$/,
                includeDependenciesRecursively: false,
              },
              {
                // React's small shared API, scheduler, store adapters and app
                // contexts are used together. Share one transport instead of
                // many tiny requests. The client renderer remains deferred.
                name: "browser-react",
                test: /[\\/]src[\\/](?:components[\\/]DiscordLink\.tsx|content[\\/]community\.ts|i18n[\\/]context\.ts|hooks[\\/]useAccessibility\.ts|lib[\\/]accessibility-preferences\.ts)$|[\\/]node_modules[\\/](?:scheduler[\\/]|use-sync-external-store[\\/]|react-dom[\\/](?:index\.js|cjs[\\/]react-dom\.(?:production|development)\.js)(?:$|\?))/,
              },
              {
                // A few lines used by the match page and by the season engine. Without a
                // piece of its own the bundler puts it in the engine, and the match page
                // then downloads the whole career before the first frame.
                name: "free-play-rival",
                test: /[\\/]src[\\/]game[\\/]sandbox-rival\.ts$/,
                includeDependenciesRecursively: false,
              },
              {
                // Lazy routes share Vite's preload helper. If it lives in the
                // app entry, each dynamic import pulls the entire entry back in.
                name: "vite-preload",
                test: /vite[\\/]preload-helper/,
              },
            ],
          },
        },
      },
    },
    // Module workers retain dynamic import boundaries. IIFE output inlined
    // Rapier's WASM and season management into every match worker startup.
    worker: { format: "es", plugins: () => [rapierWasmAsset()] },
    // Keep sandbox previews reachable, but require their exact session hostname.
    // Set PFM_DEV_ALLOWED_HOSTS before startup for an authorized preview.
    server: {
      host: "0.0.0.0",
      allowedHosts: resolveDevAllowedHosts(process.env["PFM_DEV_ALLOWED_HOSTS"]),
      watch: { ignored: ["**/verification/**", "**/dist-benchmark/**", "**/.cloudflare/**"] },
    },
    // The authoritative fallback may run on the browser's main thread too.
    // Externalize its identical binary there as well; the plugin explicitly
    // excludes server environments so SSR retains the official initialization.
    plugins: [
      ...(enableMcpRouteGenerator ? [mcpPlugin()] : []),
      ...(process.env["NODE_ENV"] !== "production" &&
      process.env["PFM_LOCAL_STUDIO_FIXTURES"] === "1"
        ? [localStudioQaTextures()]
        : []),
      workerBindingsDevStub(),
      imagetools(),
      compactShaderSource(),
      postfxLookupAssets(),
      translatedWordsAsset(),
      gpuBenchmarks(),
      preloadPlan.plugin,
      rapierWasmAsset(),
      bundleModuleAudit(),
    ],
    resolve: {
      alias: {
        "entities/lib/decode.js": path.resolve(
          import.meta.dirname,
          "node_modules/entities/lib/decode.js",
        ),
        "entities/lib/encode.js": path.resolve(
          import.meta.dirname,
          "node_modules/entities/lib/encode.js",
        ),
        // Resolve bare "entities" by the importing package to support nested
        // versions required by htmlparser2; the global alias breaks entities/decode.
      },
    },
  },
  tanstackStart: {
    client: { entry: "client" },
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server", build: { inlineCss: true } },
  },
});

export default async (env: ConfigEnv) => protectThreeSourceTags(await projectConfig(env));
