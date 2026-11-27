import { LOTTERIES, type LotterySlug } from "@/lib/lotteries";
import { gloProvider } from "./glo";
import { phonhuaiProvider } from "./phonhuai";
import type { LotteryProvider } from "./types";

export const PROVIDERS: Record<string, LotteryProvider> = {
  [gloProvider.slug]: gloProvider,
  [phonhuaiProvider.slug]: phonhuaiProvider,
};

export function getProvider(slug: string): LotteryProvider | undefined {
  return PROVIDERS[slug];
}

export function getProvidersForLottery(lottery: LotterySlug): LotteryProvider[] {
  const definition = LOTTERIES[lottery];
  const providers: LotteryProvider[] = [];

  const primary = getProvider(definition.providerSlug);
  if (primary) providers.push(primary);

  if (definition.fallbackProviderSlug) {
    const fallback = getProvider(definition.fallbackProviderSlug);
    if (fallback && fallback.slug !== primary?.slug) providers.push(fallback);
  }

  return providers;
}

export { gloProvider, phonhuaiProvider };
export type {
  DrawStatus,
  HistoryOptions,
  LotteryProvider,
  NormalizedDraw,
  NormalizedPrize,
  ValidationResult,
} from "./types";
