import { registerPageMessages } from "../page-messages";

/** Server only: every translated page, ready before the first request is rendered. */
const files = import.meta.glob<{ default: unknown }>("./*.{en,es}.ts", { eager: true });

for (const [path, { default: words }] of Object.entries(files)) {
  const [, id, language] = /^\.\/(.+)\.(en|es)\.ts$/.exec(path)!;
  registerPageMessages(id!, language as "en" | "es", words);
}
