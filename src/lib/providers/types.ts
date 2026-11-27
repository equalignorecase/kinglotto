import type { LotterySlug } from "@/lib/lotteries";

export type DrawStatus = "confirmed" | "provisional";

export interface NormalizedPrize {
  slug: string;
  nameTh: string;
  amount: string | null;
  digitCount: number;
  numbers: string[];
}

export interface NormalizedDraw {
  lotterySlug: LotterySlug;
  drawDate: string;
  drawIdentifier: string;
  sourceSlug: string;
  sourceRef: string | null;
  status: DrawStatus;
  prizes: NormalizedPrize[];
  raw: unknown;
}

export interface HistoryOptions {
  from?: string;
  to?: string;
  limit?: number;
  signal?: AbortSignal;
  /** Delay between requests, used by date-walking providers. */
  delayMs?: number;
  onProgress?: (message: string) => void;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface LotteryProvider {
  slug: string;
  name: string;
  supportedLotteries: LotterySlug[];
  supportsHistory: boolean;
  /** Maximum draws per history request, or null when the provider has no fixed cap. */
  historyLimit: number | null;
  fetchLatest(lottery: LotterySlug, signal?: AbortSignal): Promise<NormalizedDraw[]>;
  fetchHistory(
    lottery: LotterySlug,
    options?: HistoryOptions,
  ): Promise<NormalizedDraw[]>;
  normalizeResponse(raw: unknown, lottery: LotterySlug): NormalizedDraw[];
  validateDraw(draw: NormalizedDraw): ValidationResult;
}
