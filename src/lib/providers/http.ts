export class ProviderHttpError extends Error {
  readonly status: number | null;
  readonly retryable: boolean;
  readonly url: string;

  constructor(
    message: string,
    options: { status?: number | null; retryable?: boolean; url: string },
  ) {
    super(message);
    this.name = "ProviderHttpError";
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? false;
    this.url = options.url;
  }
}

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_RETRIES = 3;
const DEFAULT_BASE_DELAY_MS = 500;
const MAX_DELAY_MS = 20_000;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_DELAY_MS);
  }
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(date - Date.now(), 0), MAX_DELAY_MS);
  }
  return null;
}

export interface FetchJsonOptions {
  timeoutMs?: number;
  retries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function fetchJson(
  url: string,
  init: RequestInit,
  options: FetchJsonOptions = {},
): Promise<unknown> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
    signal,
    headers,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    try {
      const response = await fetch(url, {
        ...init,
        signal: combinedSignal,
        headers: {
          Accept: "application/json",
          "User-Agent": "KingLotto/1.0 (personal statistical dashboard)",
          ...headers,
          ...init.headers,
        },
        cache: "no-store",
      });

      if (!response.ok) {
        const retryable =
          response.status === 408 ||
          response.status === 429 ||
          response.status >= 500;
        const retryAfterMs = parseRetryAfter(
          response.headers.get("retry-after"),
        );
        const body = (await response.text()).slice(0, 500);

        if (retryable && attempt < retries) {
          const delay =
            retryAfterMs ??
            Math.min(baseDelayMs * 2 ** attempt, MAX_DELAY_MS) +
              Math.floor(Math.random() * 250);
          await sleep(delay, signal);
          continue;
        }

        throw new ProviderHttpError(
          `HTTP ${response.status} from ${url}${body ? `: ${body}` : ""}`,
          { status: response.status, retryable, url },
        );
      }

      return (await response.json()) as unknown;
    } catch (error) {
      lastError = error;

      if (error instanceof DOMException && error.name === "AbortError") {
        if (signal?.aborted) throw error;
        if (attempt < retries) {
          await sleep(
            Math.min(baseDelayMs * 2 ** attempt, MAX_DELAY_MS),
            signal,
          );
          continue;
        }
        throw new ProviderHttpError(`Request timed out: ${url}`, {
          url,
          retryable: true,
        });
      }

      if (error instanceof ProviderHttpError) {
        if (!error.retryable || attempt >= retries) throw error;
      }

      if (attempt >= retries) {
        throw error instanceof Error
          ? error
          : new ProviderHttpError(`Unknown error from ${url}`, {
              url,
              retryable: false,
            });
      }

      await sleep(
        Math.min(baseDelayMs * 2 ** attempt, MAX_DELAY_MS) +
          Math.floor(Math.random() * 250),
        signal,
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new ProviderHttpError(`Request failed: ${url}`, { url });
}
