const encoder = new TextEncoder();

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

/** Compares two secret strings in constant time via Web Crypto SHA-256 digests. */
export async function constantTimeSecretMatch(
  provided: string | null | undefined,
  expected: string | null | undefined,
): Promise<boolean> {
  if (!provided || !expected) return false;
  const [providedDigest, expectedDigest] = await Promise.all([
    sha256Bytes(provided),
    sha256Bytes(expected),
  ]);
  let diff = providedDigest.length ^ expectedDigest.length;
  for (let i = 0; i < expectedDigest.length; i++) {
    diff |= (providedDigest[i] ?? 0) ^ (expectedDigest[i] ?? 0);
  }
  return diff === 0;
}

/** Extracts a bearer token matching the strict `Bearer <token>` header syntax. */
export function extractBearerToken(authorizationHeader: string | null | undefined): string | null {
  if (!authorizationHeader) return null;
  const match = /^Bearer ([^\s,]+)$/.exec(authorizationHeader);
  return match?.[1] ?? null;
}
