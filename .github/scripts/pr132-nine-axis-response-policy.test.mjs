import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import { classifyQaHttpFailure } from "./pr132-nine-axis-response-policy.mjs";

const origin = "http://127.0.0.1:4173";

test("counts preview API 5xx as failed network evidence, even when the request completes", () => {
  const failure = classifyQaHttpFailure(
    new URL(origin + "/api/public/football-assets?lang=pt-BR"),
    503,
    origin,
    false,
  );
  assert.deepEqual(failure, {
    asset: "/api/public/football-assets",
    status: 503,
    requiredTexture: false,
    category: "api-5xx",
  });
});

test("preserves static asset failures and required KTX2 failures", () => {
  assert.equal(
    classifyQaHttpFailure(new URL(origin + "/assets/app.js"), 404, origin, false)?.category,
    "static-asset",
  );
  assert.equal(
    classifyQaHttpFailure(
      new URL("http://127.0.0.1:4193/__l5e/assets-v1/kit.ktx2"),
      404,
      origin,
      true,
    )?.category,
    "required-texture",
  );
});

test("does not mistake expected 401/403 auth boundaries or remote failures for app outages", () => {
  for (const status of [200, 302, 401, 403, 404]) {
    assert.equal(
      classifyQaHttpFailure(new URL(origin + "/api/internal/staging"), status, origin, false),
      null,
    );
  }
  assert.equal(
    classifyQaHttpFailure(
      new URL("https://example.org/api/public/football-assets"),
      503,
      origin,
      false,
    ),
    null,
  );
  assert.equal(
    classifyQaHttpFailure(new URL(origin + "/images/logo.png"), 404, origin, false),
    null,
  );
});

test("classifies an actual HTTP 503 response from a loopback fixture", async () => {
  const server = createServer((_req, res) => {
    res.writeHead(503, { "content-type": "application/json" });
    res.end(JSON.stringify({ available: false }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const port = server.address().port;
    const local = "http://127.0.0.1:" + port;
    const response = await fetch(local + "/api/public/football-assets");
    assert.equal(response.status, 503);
    assert.equal(
      classifyQaHttpFailure(new URL(response.url), response.status, local, false)?.category,
      "api-5xx",
    );
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
