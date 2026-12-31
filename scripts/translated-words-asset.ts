import { readFileSync } from "node:fs";
import path from "node:path";
import { runnerImport, type Plugin } from "vite";

/** Files that only hold the English or Spanish words of a page, a scene or a saved text. */
const WORDS = /\/src\/i18n\/(?:pages\/(.+)\.(en|es)|(saved|scenes)\/(en|es))\.ts$/;
const DYNAMIC_IMPORT = /\bimport\(\s*(["'])([^"']+)\1\s*\)/g;

/** `pages/home.en.ts` becomes `home.en.words.json`; anything else is not ours. */
export function wordsAssetName(file: string): string | null {
  const match = WORDS.exec(file.replaceAll("\\", "/"));
  return match ? `${match[1] ?? match[3]}.${match[2] ?? match[4]}.words.json` : null;
}

/** What the browser runs instead of the import: the same promise, with data for code. */
export const wordsRequest = (url: string) =>
  `fetch(${url}).then((r)=>r.ok?r.json():Promise.reject(new Error("words "+r.status))).then((w)=>({default:w}))`;

/**
 * Translated words are data, not code. Written as modules they were compiled as
 * JavaScript by every reader of that language; as static files the browser parses
 * them as JSON, like the dictionaries of the other languages. Sources, types and
 * the server stay as they are.
 */
export function translatedWordsAsset(): Plugin {
  return {
    name: "pfm-translated-words-asset",
    apply: "build",
    applyToEnvironment: (environment) => environment.config.consumer === "client",
    enforce: "pre",
    async transform(code, id) {
      const file = id.split("?")[0]!;
      if (!/\.tsx?$/.test(file) || !code.includes("import(")) return;
      let result = code;
      for (const [call, , specifier] of code.matchAll(DYNAMIC_IMPORT)) {
        if (!/(?:\.(?:en|es)|\/(?:en|es))$/.test(specifier!)) continue;
        const target = (await this.resolve(specifier!, id))?.id.split("?")[0];
        const name = target && wordsAssetName(target);
        if (!name) continue;
        this.addWatchFile(target);
        const { module } = await runnerImport<{ default: unknown }>(target, {
          configFile: false,
          logLevel: "error",
        });
        const source = JSON.stringify(module.default);
        if (source === undefined || /\bfunction\b|=>/.test(stripStrings(target)))
          throw new Error(`${path.basename(target)} is not plain words; keep it a module.`);
        const reference = this.emitFile({ type: "asset", name, source });
        result = result.replace(call, () =>
          wordsRequest(`import.meta.ROLLUP_FILE_URL_${reference}`),
        );
      }
      return result === code ? undefined : { code: result, map: null };
    },
  };
}

const stripStrings = (file: string) =>
  readFileSync(file, "utf8").replace(
    /"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/\*[\s\S]*?\*\/|\/\/.*/g,
    "",
  );
