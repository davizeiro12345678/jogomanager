import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";
import { renderErrorPage } from "./lib/error-page";
import { secureResponse, CSP_NONCE_HEADER } from "./lib/security-headers";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

async function resolveCloudflareEnv(request: Request): Promise<unknown> {
  const attached = (
    request as Request & {
      runtime?: { name?: string; cloudflare?: { env?: unknown } };
    }
  ).runtime;
  const env =
    attached && (attached.name === "cloudflare" || attached.name === undefined)
      ? attached.cloudflare?.env
      : undefined;
  if (env && typeof env === "object") return env;
  try {
    return (await import("cloudflare:workers")).env;
  } catch {
    return undefined;
  }
}

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  if (new URL(request.url).pathname.startsWith("/lovable/")) return next();
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) throw error;
    console.error(error);
    const nonce = request.headers.get(CSP_NONCE_HEADER) ?? undefined;
    return secureResponse(
      new Response(renderErrorPage(nonce), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
      request,
      nonce,
      import.meta.env.DEV,
      await resolveCloudflareEnv(request),
    );
  }
});

// Defining start.ts opts out of Start's automatic CSRF middleware.
const csrfMiddleware = createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" });
const securityHeadersMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  if (result.response instanceof Response) {
    result.response = secureResponse(
      result.response,
      request,
      request.headers.get(CSP_NONCE_HEADER) ?? undefined,
      import.meta.env.DEV,
      await resolveCloudflareEnv(request),
    );
  }
  return result;
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, securityHeadersMiddleware, csrfMiddleware],
}));
