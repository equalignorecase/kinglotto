import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Constant-time comparison of the provided secret against the configured
 * secret. Values are hashed first so differing lengths do not leak timing.
 */
export function verifySecret(provided: string | null, expected: string | null): boolean {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export function readBearerSecret(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) {
    return header.slice(7).trim() || null;
  }
  return request.headers.get("x-sync-secret");
}

export function configuredSyncSecret(): string | null {
  return (
    process.env.SYNC_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    null
  );
}
