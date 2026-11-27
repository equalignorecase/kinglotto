import type { DrawStatus } from "@/lib/providers/types";

export interface PrizeLike {
  slug: string;
  numbers: string[];
}

export interface ExistingDrawLike {
  status: DrawStatus;
  sourceSlug: string;
  prizes: PrizeLike[];
}

export interface IncomingDrawLike {
  status: DrawStatus;
  sourceSlug: string;
  prizes: PrizeLike[];
}

export type WriteAction = "insert" | "skip" | "update" | "conflict";

export interface WriteDecision {
  action: WriteAction;
  reason: string;
}

export function prizeSignature(prizes: PrizeLike[]): string {
  return prizes
    .map((prize) => `${prize.slug}:${[...prize.numbers].sort().join(",")}`)
    .sort()
    .join("|");
}

/**
 * Decides how an incoming draw may be written.
 *
 * Safety rules:
 * - Official (confirmed) data is never overwritten automatically.
 * - A provisional draw can be upgraded to confirmed when the official source
 *   arrives.
 * - A provisional draw from the same source may be corrected by that source.
 * - Any other disagreement is recorded as a conflict and left untouched.
 */
export function decideDrawWrite(
  existing: ExistingDrawLike | null,
  incoming: IncomingDrawLike,
): WriteDecision {
  if (!existing) {
    return { action: "insert", reason: "new-draw" };
  }

  if (prizeSignature(existing.prizes) === prizeSignature(incoming.prizes)) {
    return { action: "skip", reason: "identical" };
  }

  if (existing.status === "confirmed") {
    return { action: "conflict", reason: "official-data-is-immutable" };
  }

  if (incoming.status === "confirmed") {
    return { action: "update", reason: "official-upgrade" };
  }

  if (existing.sourceSlug === incoming.sourceSlug) {
    return { action: "update", reason: "same-source-correction" };
  }

  return { action: "conflict", reason: "source-disagreement" };
}
