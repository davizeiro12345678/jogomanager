export interface TextureFailure {
  attempts: number;
  retryAt: number;
  permanent: boolean;
}

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = 30_000;
const PERMANENT_DECODE_ERROR_PATTERN =
  /invalid or unsupported \.ktx2 file|missing ktx\s*2(?:\.0)? identifier|missing ktx2|invalid ktx2|not a ktx2|ktx2.*(?:identifier|header|magic)|unknown basis encoding|invalid texture|\.startTranscoding failed|\.transcodeImage failed|transcod.*fail|failed to identify transcoding target|unsupported (?:vkFormat|supercompressionScheme|pixelDepth|ktx2|format|transcode)|unexpected token\s*['"]?<|<!doctype|<html|text\/html/i;

/** Immutable missing assets cannot recover by retrying them every rig mount. */
export function textureFailureAfter(
  previous: TextureFailure | undefined,
  now: number,
  status?: number,
  permanentDecodeError = false,
): TextureFailure {
  const attempts = (previous?.attempts ?? 0) + 1;
  return {
    attempts,
    retryAt: now + BACKOFF_MS * 2 ** (attempts - 1),
    permanent:
      permanentDecodeError || status === 404 || status === 410 || status === 401 || status === 403,
  };
}

export function canRequestTexture(failure: TextureFailure | undefined, now: number): boolean {
  return (
    !failure || (!failure.permanent && failure.attempts < MAX_ATTEMPTS && now >= failure.retryAt)
  );
}

/**
 * A procedural map is expensive to paint on the main thread. Keep its
 * lightweight neutral replacement while a compressed asset can still arrive,
 * and only pay for the procedural fallback after the request has exhausted
 * every bounded retry.
 */
export function needsProceduralTextureFallback(failure: TextureFailure | undefined): boolean {
  return Boolean(failure && !canRequestTexture(failure, Number.POSITIVE_INFINITY));
}

/** Schedules one bounded retry and returns a cleanup function for scene disposal. */
export function scheduleTextureRetry(
  failure: TextureFailure,
  now: number,
  retry: () => void,
): (() => void) | null {
  if (!canRequestTexture(failure, failure.retryAt)) return null;
  const timer = globalThis.setTimeout(retry, Math.max(0, failure.retryAt - now));
  return () => globalThis.clearTimeout(timer);
}

/** Three FileLoader's HTTP errors carry the failed Response. */
export function textureHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("status" in error && typeof (error as { status?: unknown }).status === "number") {
    return (error as { status: number }).status;
  }
  // FileLoader can return a Response-like error, while browsers commonly
  // surface the failed XMLHttpRequest as target/currentTarget of ProgressEvent.
  // Treat both forms the same so immutable 404/403 assets immediately unlock
  // the cached procedural fallback instead of wasting three delayed retries.
  for (const key of ["response", "target", "currentTarget"] as const) {
    const candidate = (error as { response?: unknown; target?: unknown; currentTarget?: unknown })[
      key
    ];
    if (
      candidate &&
      typeof candidate === "object" &&
      "status" in candidate &&
      typeof candidate.status === "number"
    )
      return candidate.status;
  }
  return undefined;
}

/**
 * Malformed KTX2 / Basis headers (including HTML SPA fallbacks returned with
 * HTTP 200) are permanent asset corruption and should not waste retry timers.
 */
export function isPermanentTextureDecodeError(error: unknown): boolean {
  const status = textureHttpStatus(error);
  if (status === 200 || status === 415) return true;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : error &&
            typeof error === "object" &&
            "message" in error &&
            typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : "";
  return message.length > 0 && PERMANENT_DECODE_ERROR_PATTERN.test(message);
}
