/**
 * The browser's "requestfailed" event does not fire for HTTP 5xx responses.
 * Record local API outages separately from expected auth failures (401/403).
 * This classification is evidence only; it never retries or mutates APIs.
 */
export function classifyQaHttpFailure(url, status, appOrigin, requiredTexture) {
  if (!Number.isInteger(status) || status < 400) return null;
  if (requiredTexture) {
    return { asset: url.pathname, status, requiredTexture: true, category: "required-texture" };
  }
  if (url.origin !== appOrigin) return null;
  if (/\.(?:js|css|wasm)$/i.test(url.pathname)) {
    return { asset: url.pathname, status, requiredTexture: false, category: "static-asset" };
  }
  if (status >= 500 && url.pathname.startsWith("/api/")) {
    return { asset: url.pathname, status, requiredTexture: false, category: "api-5xx" };
  }
  return null;
}
