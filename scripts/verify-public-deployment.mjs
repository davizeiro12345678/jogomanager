import { pathToFileURL } from "node:url";
import { verifyPublicSeo } from "./verify-public-seo.mjs";

const PUBLIC_CHECKS = [
  { url: "https://jogomanager.com/api/health", type: "json" },
  { url: "https://jogomanager.com/", type: "html" },
  { url: "https://www.jogomanager.com/", type: "html", followCanonical: true },
];

export async function verifyPublicDeployment({
  expectedSha,
  fetchImpl = fetch,
  report = console.log,
} = {}) {
  if (typeof expectedSha !== "string" || !/^[a-f0-9]{40}$/.test(expectedSha)) {
    throw new Error("The expected commit must be a full 40-character lowercase Git SHA.");
  }
  for (const { url, type, followCanonical } of PUBLIC_CHECKS) {
    const response = await fetchImpl(url, {
      redirect: followCanonical ? "follow" : "manual",
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status !== 200) {
      // A 403 may come from the Worker, an upstream service, or a Cloudflare security rule.
      // Use only the sanitized Ray ID to correlate the request with Security Events.
      const rayHeader = response.headers.get("cf-ray") ?? "";
      const ray = /^[a-f0-9]{8,32}-[a-z]{3}$/i.test(rayHeader) ? rayHeader : "unavailable";
      const challenge = response.headers.get("cf-mitigated") === "challenge";
      const diagnostic =
        response.status === 403
          ? ` [CF-Ray: ${ray}; Cloudflare challenge: ${challenge ? "yes" : "no"}; inspect Security Events and origin logs]`
          : "";
      throw new Error(
        `${url}: expected HTTP 200 for anonymous visitors; got ${response.status}${diagnostic}`,
      );
    }
    const destination = new URL(response.url || url);
    if (
      destination.hostname === "cloudflareaccess.com" ||
      destination.hostname.endsWith(".cloudflareaccess.com") ||
      destination.pathname.startsWith("/cdn-cgi/access/")
    ) {
      throw new Error(`${url}: redirected to Cloudflare Access login`);
    }
    if (
      destination.origin !== "https://jogomanager.com" &&
      destination.origin !== "https://www.jogomanager.com"
    ) {
      throw new Error(`${url}: unexpected public origin: ${destination.origin}`);
    }
    if (followCanonical && destination.href !== "https://jogomanager.com/") {
      throw new Error(
        `${url}: expected canonical homepage redirect to https://jogomanager.com/; received ${destination.origin}${destination.pathname}`,
      );
    }
    const body = await response.text();
    if (/Cloudflare Access|\/cdn-cgi\/access\/login|Log in to .*Cloudflare Workers/i.test(body)) {
      throw new Error(`${url}: Cloudflare Access login page served instead of the public app`);
    }
    const contentType = response.headers.get("content-type") || "";
    const nosniff = (response.headers.get("x-content-type-options") || "").trim().toLowerCase();
    const hsts = response.headers.get("strict-transport-security") || "";
    if (type === "json") {
      if (!contentType.includes("application/json")) {
        throw new Error(`${url}: expected JSON health, received ${contentType}`);
      }
      const health = JSON.parse(body);
      if (health.status !== "ready") {
        throw new Error(`${url}: backend health is not ready: ${health.status}`);
      }
      const deployedSha = health.release?.commit;
      if (typeof deployedSha !== "string" || !/^[a-f0-9]{40}$/.test(deployedSha)) {
        throw new Error(`${url}: missing or invalid deployed commit identity`);
      }
      if (deployedSha !== expectedSha) {
        throw new Error(
          `${url}: deployed commit does not match ${expectedSha}; got ${deployedSha}`,
        );
      }
      const cacheControl = response.headers.get("cache-control") || "";
      if (!/\bno-store\b/i.test(cacheControl)) {
        throw new Error(`${url}: expected no-store Cache-Control on health endpoint`);
      }
    } else {
      if (!contentType.includes("text/html") || !/Pro Football Manager 3D/i.test(body)) {
        throw new Error(`${url}: expected public game HTML, got unexpected content`);
      }
      const frameOptions = (response.headers.get("x-frame-options") || "").trim().toUpperCase();
      if (frameOptions !== "SAMEORIGIN") {
        throw new Error(`${url}: expected X-Frame-Options: SAMEORIGIN on HTML response`);
      }
      const csp = response.headers.get("content-security-policy") || "";
      if (!/\bobject-src\s+'none'/i.test(csp) || !/\bscript-src-attr\s+'none'/i.test(csp)) {
        throw new Error(`${url}: missing required Content-Security-Policy hardening directives`);
      }
    }
    if (nosniff !== "nosniff") {
      throw new Error(`${url}: expected X-Content-Type-Options: nosniff`);
    }
    if (!/\bmax-age=[1-9]\d*/i.test(hsts)) {
      throw new Error(`${url}: missing valid Strict-Transport-Security header`);
    }
    report(`PASS anonymous public access: ${url}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await verifyPublicDeployment({ expectedSha: process.env["EXPECTED_COMMIT_SHA"] });
    await verifyPublicSeo();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Public deployment verification failed");
    process.exitCode = 1;
  }
}
