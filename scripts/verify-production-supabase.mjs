import { open, readdir } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DEFAULT_PROJECT_REF = "lguqnwvsfeefxamzeyos";

export function productionSupabaseConfig(env) {
  const ref = env.EXPECTED_PRODUCTION_SUPABASE_REF || DEFAULT_PROJECT_REF;
  if (!/^[a-z0-9]{20}$/.test(ref))
    throw new Error("Invalid expected production Supabase project ref.");
  if (env.VITE_SUPABASE_PROJECT_ID && env.VITE_SUPABASE_PROJECT_ID !== ref)
    throw new Error("The browser Supabase project ID does not match the expected project.");
  const rawUrl = env.VITE_SUPABASE_URL;
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("The browser Supabase URL is missing or invalid.");
  }
  if (
    url.protocol !== "https:" ||
    url.host !== `${ref}.supabase.co` ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("The browser Supabase URL does not identify the expected production project.");
  if (!key || key.startsWith("sb_secret_"))
    throw new Error("A publishable Supabase key is required.");
  if (key.startsWith("eyJ")) {
    let claims;
    try {
      claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString());
    } catch {
      throw new Error("The legacy browser key is invalid.");
    }
    if (claims.role !== "anon" || (claims.ref && claims.ref !== ref))
      throw new Error("The legacy browser key is not an anon key for the expected project.");
  } else if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error("The browser Supabase key has an invalid format.");
  }
  if (env.SUPABASE_URL && new URL(env.SUPABASE_URL).href !== `${url.origin}/`)
    throw new Error("Server and browser Supabase projects differ.");
  if (env.SUPABASE_PUBLISHABLE_KEY && env.SUPABASE_PUBLISHABLE_KEY !== key)
    throw new Error("Server and browser publishable Supabase keys differ.");
  return { url: url.origin, key };
}

export async function verifyProductionSupabase(env, fetchImpl = fetch) {
  const config = productionSupabaseConfig(env);
  let response;
  try {
    response = await fetchImpl(`${config.url}/auth/v1/settings`, {
      headers: { apikey: config.key },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new Error("Could not verify production Supabase connectivity.");
  }
  if (!response.ok)
    throw new Error(`Production Supabase rejected the public key (HTTP ${response.status}).`);
  return config;
}

// The Worker and the browser can differ even if their deployment variables match:
// Vite substitutes the browser values at build time. Inspect the built client.
export async function verifyBrowserSupabaseBundle(
  assetDir,
  config,
  { expectedStripeKey, forbiddenProjectUrl, environment = "production" } = {},
) {
  const files = await readdir(assetDir, { withFileTypes: true });
  const clients = [];
  let stripeKeyFound = false;
  for (const file of files) {
    if (!file.name.endsWith(".js")) continue;
    // CI assets are untrusted generated output. Refuse symlinks even if a
    // neighboring process swaps a regular entry after readdir() enumerates it.
    if (file.isSymbolicLink()) throw new Error("Symlinked browser bundle asset");
    if (!file.isFile()) throw new Error("Unexpected browser bundle asset type");
    const handle = await open(
      path.join(assetDir, file.name),
      constants.O_RDONLY | constants.O_NOFOLLOW,
    );
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size > 16 * 1024 * 1024)
        throw new Error("Browser bundle asset too large or not regular");
      const contents = await handle.readFile({ encoding: "utf8" });
      if (forbiddenProjectUrl && contents.includes(forbiddenProjectUrl))
        throw new Error("The built browser contains a forbidden Supabase project.");
      if (expectedStripeKey) {
        for (const key of contents.matchAll(/\bpk_(?:test|live)_[A-Za-z0-9_]+\b/g)) {
          if (key[0] !== expectedStripeKey)
            throw new Error("The built browser contains an unexpected Stripe publishable key.");
          stripeKeyFound = true;
        }
      }
      if (contents.includes("Missing Supabase environment variable")) clients.push(contents);
    } finally {
      await handle.close();
    }
  }
  if (
    !clients.length ||
    clients.some((contents) => !contents.includes(config.url) || !contents.includes(config.key))
  )
    throw new Error(
      `The built browser Supabase client does not match the verified ${environment} configuration.`,
    );
  if (expectedStripeKey && !stripeKeyFound)
    throw new Error("The built browser is missing the expected Stripe publishable key.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    await verifyProductionSupabase(process.env);
    console.log("Production browser Supabase project and public key verified.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Supabase verification failed.");
    process.exitCode = 1;
  }
}
