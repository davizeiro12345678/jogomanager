import Stripe from "stripe";
import { getServerEnv, requireServerEnv } from "./cloudflare-env.server";

const getEnv = (key: string, request?: Request): string => requireServerEnv(key, request);

export type StripeEnv = "sandbox" | "live";

const GATEWAY_STRIPE_BASE = "https://connector-gateway.lovable.dev/stripe";

function isStripeEnvironment(value: string): value is StripeEnv {
  return value === "sandbox" || value === "live";
}

/**
 * Resolves the payment environment from trusted deployment configuration.
 *
 * `VITE_PAYMENTS_CLIENT_TOKEN` is only a legacy fallback read from the server
 * process at build/deploy time. It is never read from an HTTP request, so a
 * browser cannot switch a production checkout to the sandbox (or the reverse).
 */
export function resolveConfiguredStripeEnvironment(
  options: {
    deploymentEnvironment?: string | undefined;
    clientToken?: string | undefined;
    liveApiKeyConfigured?: boolean | undefined;
  } = {},
): StripeEnv {
  const deploymentEnvironment = options.deploymentEnvironment?.trim().toLowerCase();
  if (deploymentEnvironment && !isStripeEnvironment(deploymentEnvironment)) {
    throw new Error("PAYMENTS_ENVIRONMENT deve ser sandbox ou live.");
  }

  const clientToken = options.clientToken?.trim();
  let tokenEnvironment: StripeEnv | undefined;
  if (clientToken?.startsWith("pk_test_")) tokenEnvironment = "sandbox";
  else if (clientToken?.startsWith("pk_live_")) tokenEnvironment = "live";
  else if (clientToken) {
    throw new Error("VITE_PAYMENTS_CLIENT_TOKEN deve ser uma chave pública Stripe válida.");
  }

  const resolvedEnvironment = deploymentEnvironment
    ? isStripeEnvironment(deploymentEnvironment)
      ? deploymentEnvironment
      : undefined
    : options.liveApiKeyConfigured
      ? "live"
      : tokenEnvironment;

  if (resolvedEnvironment && tokenEnvironment && resolvedEnvironment !== tokenEnvironment) {
    throw new Error(
      "PAYMENTS_ENVIRONMENT não corresponde à chave pública Stripe configurada para este deploy.",
    );
  }

  if (resolvedEnvironment) return resolvedEnvironment;

  throw new Error(
    "Pagamentos não configurados para este deploy. Defina PAYMENTS_ENVIRONMENT ou VITE_PAYMENTS_CLIENT_TOKEN.",
  );
}

/**
 * Server-only boundary for checkout, claim, portal, and webhook handlers.
 * A caller must never be allowed to provide this value in a browser payload or
 * make a webhook query string authoritative.
 */
export function getConfiguredStripeEnvironment(request?: Request): StripeEnv {
  // The preview build ships the test publishable key; let that key decide so
  // the preview runs in sandbox instead of rejecting the live deployment flag.
  const isPreviewBuild = import.meta.env.DEV;
  return resolveConfiguredStripeEnvironment({
    deploymentEnvironment: isPreviewBuild
      ? undefined
      : getServerEnv("PAYMENTS_ENVIRONMENT", request),
    clientToken:
      getServerEnv("VITE_PAYMENTS_CLIENT_TOKEN", request) ??
      import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"],
    liveApiKeyConfigured:
      !isPreviewBuild && Boolean(getServerEnv("STRIPE_LIVE_API_KEY", request)?.trim()),
  });
}

export function getConnectionApiKey(env: StripeEnv, request?: Request): string {
  return env === "sandbox"
    ? getEnv("STRIPE_SANDBOX_API_KEY", request)
    : getEnv("STRIPE_LIVE_API_KEY", request);
}

export function createStripeClient(env: StripeEnv, request?: Request): Stripe {
  const connectionApiKey = getConnectionApiKey(env, request);
  // Native Stripe keys work directly on Cloudflare. Connector tokens retain
  // the existing Lovable gateway flow for deployments that still use it.
  if (/^(?:sk|rk)_(?:test|live)_/.test(connectionApiKey)) {
    const expected = env === "live" ? /^(?:sk|rk)_live_/ : /^(?:sk|rk)_test_/;
    if (!expected.test(connectionApiKey))
      throw new Error("A chave privada Stripe não corresponde ao ambiente configurado.");
    return new Stripe(connectionApiKey, {
      apiVersion: "2026-11-18.endive",
      httpClient: Stripe.createFetchHttpClient((input, init) =>
        fetch(input, { ...init, redirect: "manual" }),
      ),
    });
  }
  const lovableApiKey = getEnv("LOVABLE_API_KEY", request);

  return new Stripe(connectionApiKey, {
    apiVersion: "2026-11-18.endive",
    httpClient: Stripe.createFetchHttpClient((input, init) => {
      const stripeUrl = input instanceof Request ? input.url : input.toString();
      const gatewayUrl = stripeUrl.replace("https://api.stripe.com", GATEWAY_STRIPE_BASE);
      return fetch(gatewayUrl, {
        ...init,
        redirect: "manual",
        headers: {
          ...Object.fromEntries(
            new Headers(
              init?.headers ?? (input instanceof Request ? input.headers : undefined),
            ).entries(),
          ),
          "X-Connection-Api-Key": connectionApiKey,
          "Lovable-API-Key": lovableApiKey,
        },
      });
    }),
  });
}

export function getStripeErrorMessage(error: unknown): string {
  if (error && typeof error === "object") {
    const stripeError = error as {
      message?: string;
      type?: string;
      code?: string;
      decline_code?: string;
      param?: string;
      requestId?: string;
      raw?: {
        message?: string;
        type?: string;
        code?: string;
        decline_code?: string;
        param?: string;
        requestId?: string;
      };
    };

    const message = stripeError.raw?.message ?? stripeError.message;
    if (message) {
      const details = [
        stripeError.raw?.type ?? stripeError.type,
        stripeError.raw?.code ?? stripeError.code,
        stripeError.raw?.decline_code ?? stripeError.decline_code,
        stripeError.raw?.param ?? stripeError.param,
        stripeError.raw?.requestId ?? stripeError.requestId,
      ].filter(Boolean);
      return details.length ? `${message} (${details.join(", ")})` : message;
    }
  }

  return "Stripe request failed";
}

export async function verifyWebhook(req: Request, env: StripeEnv): Promise<Stripe.Event> {
  const signature = req.headers.get("stripe-signature");
  const maxBytes = 1_048_576;
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes)
    throw new Error("Webhook body too large");
  if (!signature || signature.length > 4096 || !req.body)
    throw new Error("Missing signature or body");
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new Error("Webhook body too large");
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  const secret =
    env === "sandbox"
      ? getEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", req)
      : getEnv("PAYMENTS_LIVE_WEBHOOK_SECRET", req);

  if (!signature || !body) {
    throw new Error("Missing signature or body");
  }

  let timestamp: string | undefined;
  const v1Signatures: string[] = [];
  for (const part of signature.split(",")) {
    const [key, value] = part.split("=", 2);
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) v1Signatures.push(value);
  }

  if (
    !timestamp ||
    !/^\d{1,16}$/.test(timestamp) ||
    !Number.isSafeInteger(Number(timestamp)) ||
    v1Signatures.length === 0 ||
    v1Signatures.some((value) => !/^[a-f0-9]{64}$/.test(value))
  ) {
    throw new Error("Invalid signature format");
  }

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (age > 300) {
    throw new Error("Webhook timestamp too old");
  }

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(`${timestamp}.${body}`),
  );
  const expected = Buffer.from(new Uint8Array(signed)).toString("hex");

  const matchesSignature = v1Signatures.some((candidate) => {
    let difference = 0;
    for (let index = 0; index < expected.length; index++)
      difference |= expected.charCodeAt(index) ^ candidate.charCodeAt(index);
    return difference === 0;
  });
  if (!matchesSignature) {
    throw new Error("Invalid webhook signature");
  }

  const event = JSON.parse(body) as Stripe.Event;
  if (
    !event ||
    event.object !== "event" ||
    typeof event.id !== "string" ||
    !/^evt_[A-Za-z0-9_]{1,116}$/.test(event.id) ||
    typeof event.type !== "string" ||
    event.type.length > 100 ||
    !Number.isSafeInteger(event.created) ||
    event.created < 0 ||
    event.livemode !== (env === "live") ||
    !event.data?.object ||
    typeof event.data.object !== "object"
  ) {
    throw new Error("Invalid webhook event or environment");
  }
  return event;
}
