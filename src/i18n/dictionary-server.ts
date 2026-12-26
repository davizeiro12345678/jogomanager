/** Development reads the sources. */
const SOURCES = import.meta.env.DEV
  ? import.meta.glob<unknown>("./dictionaries/*.words.json", { import: "default" })
  : {};

/**
 * Server only. The published Worker asks its own static files: 23 dictionaries
 * inside its code would not fit the size limit of a Worker.
 */
export async function readDictionaryFile(path: string, source: string): Promise<unknown> {
  const read = SOURCES[source];
  if (read) return read();
  let files: { fetch: (url: URL) => Promise<Response> } | undefined;
  try {
    files = (await import("cloudflare:workers")).env["ASSETS"] as typeof files;
  } catch {
    // Local Node previews have no cloudflare:workers: they answer in English.
  }
  if (!files) throw new Error("This server has no static files binding.");
  const response = await files.fetch(new URL(path, "https://assets.local"));
  if (!response.ok) throw new Error(`Dictionary ${path} answered ${response.status}.`);
  return response.json();
}
