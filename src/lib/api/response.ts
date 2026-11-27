import { NextResponse } from "next/server";

export interface ApiErrorBody {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: string[];
  };
}

export function apiOk<T>(
  data: T,
  init?: { status?: number; cacheSeconds?: number },
): NextResponse {
  const response = NextResponse.json(
    { ok: true, data },
    { status: init?.status ?? 200 },
  );
  if (init?.cacheSeconds != null) {
    response.headers.set(
      "Cache-Control",
      `public, s-maxage=${init.cacheSeconds}, stale-while-revalidate=${init.cacheSeconds * 2}`,
    );
  } else {
    response.headers.set("Cache-Control", "no-store");
  }
  return response;
}

export function apiError(
  code: string,
  message: string,
  status = 400,
  details?: string[],
): NextResponse<ApiErrorBody> {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details && details.length > 0 ? { details } : {}),
      },
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export function zodDetails(error: {
  issues: Array<{ path: Array<string | number | symbol>; message: string }>;
}): string[] {
  return error.issues.slice(0, 8).map((issue) => {
    const path = issue.path
      .map((segment) => String(segment))
      .filter(Boolean)
      .join(".");
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
