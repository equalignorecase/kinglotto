import { DatabaseNotConfiguredError, isDatabaseConfigured } from "@/db";

export type LoadFailureReason = "no-db" | "no-schema" | "error";

export type LoadResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: LoadFailureReason; message: string };

export async function loadData<T>(
  loader: () => Promise<T>,
): Promise<LoadResult<T>> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      reason: "no-db",
      message: "DATABASE_URL is not configured",
    };
  }

  try {
    return { ok: true, data: await loader() };
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return { ok: false, reason: "no-db", message: error.message };
    }

    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code)
        : "";

    if (code === "42P01" || code === "42703" || code === "3D000") {
      return {
        ok: false,
        reason: "no-schema",
        message:
          error instanceof Error ? error.message : "Database schema is missing",
      };
    }

    console.error("[page-data] failed to load data", error);
    return {
      ok: false,
      reason: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export function assertOk<T>(result: LoadResult<T>): T {
  if (!result.ok) throw new Error(result.message);
  return result.data;
}
