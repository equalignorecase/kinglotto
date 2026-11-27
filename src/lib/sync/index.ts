import { and, eq, gte, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { getDb, getPool } from "@/db";
import {
  dataConflicts,
  dataSources,
  drawPrizes,
  draws,
  lotteryTypes,
  syncLogs,
} from "@/db/schema";
import { getLottery, getPrize, type LotterySlug } from "@/lib/lotteries";
import { getProvidersForLottery } from "@/lib/providers";
import type { NormalizedDraw } from "@/lib/providers/types";
import { addDaysIso, isValidIsoDate, todayInBangkok } from "@/lib/utils";
import { decideDrawWrite, type ExistingDrawLike } from "./decide";
import { schema } from "@/db";

type Db = NodePgDatabase<typeof schema>;

export interface SyncLotteryOptions {
  /** Fill missing draws between the last stored draw and the latest draw. */
  fillGaps?: boolean;
  signal?: AbortSignal;
  onProgress?: (message: string) => void;
}

export interface SyncSummary {
  lotterySlug: LotterySlug;
  status: "success" | "partial" | "error" | "skipped";
  provider: string | null;
  fallbackUsed: boolean;
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  conflictCount: number;
  errorMessage: string | null;
  syncLogId: string | null;
  startedAt: string;
  finishedAt: string;
  messages: string[];
}

interface WriteCounters {
  inserted: number;
  updated: number;
  skipped: number;
  conflicts: number;
}

async function writeDraw(
  db: Db,
  lotteryTypeId: string,
  sourceId: string,
  incoming: NormalizedDraw,
): Promise<{ action: string; reason: string }> {
  const [existingRow] = await db
    .select({
      id: draws.id,
      status: draws.status,
      sourceId: draws.sourceId,
      sourceSlug: dataSources.slug,
    })
    .from(draws)
    .innerJoin(dataSources, eq(draws.sourceId, dataSources.id))
    .where(
      and(
        eq(draws.lotteryTypeId, lotteryTypeId),
        eq(draws.drawDate, incoming.drawDate),
      ),
    )
    .limit(1);

  let existing: ExistingDrawLike | null = null;

  if (existingRow) {
    const existingPrizes = await db
      .select({ slug: drawPrizes.prizeSlug, numbers: drawPrizes.numbers })
      .from(drawPrizes)
      .where(eq(drawPrizes.drawId, existingRow.id));

    existing = {
      status: existingRow.status,
      sourceSlug: existingRow.sourceSlug,
      prizes: existingPrizes,
    };
  }

  const decision = decideDrawWrite(existing, incoming);

  if (decision.action === "insert") {
    await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(draws)
        .values({
          lotteryTypeId,
          sourceId,
          drawDate: incoming.drawDate,
          drawIdentifier: incoming.drawIdentifier,
          sourceRef: incoming.sourceRef,
          status: incoming.status,
          rawResponse: incoming.raw as object,
          fetchedAt: new Date(),
          updatedAt: new Date(),
        })
        .returning({ id: draws.id });

      if (!inserted) throw new Error("Failed to insert draw");

      await tx.insert(drawPrizes).values(
        incoming.prizes.map((prize) => ({
          drawId: inserted.id,
          prizeSlug: prize.slug,
          prizeName: prize.nameTh,
          amount: prize.amount,
          digitCount: prize.digitCount,
          numbers: prize.numbers,
        })),
      );
    });
    return decision;
  }

  if (decision.action === "skip") {
    return decision;
  }

  if (decision.action === "update" && existingRow) {
    await db.transaction(async (tx) => {
      await tx
        .update(draws)
        .set({
          sourceId,
          drawIdentifier: incoming.drawIdentifier,
          sourceRef: incoming.sourceRef,
          status: incoming.status,
          rawResponse: incoming.raw as object,
          fetchedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(draws.id, existingRow.id));

      await tx.delete(drawPrizes).where(eq(drawPrizes.drawId, existingRow.id));
      await tx.insert(drawPrizes).values(
        incoming.prizes.map((prize) => ({
          drawId: existingRow.id,
          prizeSlug: prize.slug,
          prizeName: prize.nameTh,
          amount: prize.amount,
          digitCount: prize.digitCount,
          numbers: prize.numbers,
        })),
      );
    });
    return decision;
  }

  if (existingRow) {
    await db.insert(dataConflicts).values({
      drawId: existingRow.id,
      incomingSourceId: sourceId,
      reason: decision.reason,
      existingPrizes: existing?.prizes ?? [],
      incomingPrizes: incoming.prizes,
    });
  }

  return decision;
}

async function persistDraws(
  db: Db,
  lotteryTypeId: string,
  sourceId: string,
  allDraws: NormalizedDraw[],
): Promise<{ counters: WriteCounters; messages: string[] }> {
  const counters: WriteCounters = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    conflicts: 0,
  };
  const messages: string[] = [];

  const sorted = [...allDraws].sort((a, b) =>
    a.drawDate < b.drawDate ? -1 : 1,
  );

  for (const draw of sorted) {
    const decision = await writeDraw(db, lotteryTypeId, sourceId, draw);
    switch (decision.action) {
      case "insert":
        counters.inserted += 1;
        break;
      case "update":
        counters.updated += 1;
        messages.push(`อัปเดตงวด ${draw.drawDate}: ${decision.reason}`);
        break;
      case "skip":
        counters.skipped += 1;
        break;
      case "conflict":
        counters.conflicts += 1;
        messages.push(`พบข้อมูลขัดแย้งงวด ${draw.drawDate}: ${decision.reason}`);
        break;
    }
  }

  return { counters, messages };
}

async function resolveLotteryTypeId(
  db: Db,
  slug: LotterySlug,
): Promise<string> {
  const [row] = await db
    .select({ id: lotteryTypes.id })
    .from(lotteryTypes)
    .where(eq(lotteryTypes.slug, slug))
    .limit(1);
  if (!row) {
    throw new Error(
      `Lottery type "${slug}" is not seeded. Run "pnpm db:seed" first.`,
    );
  }
  return row.id;
}

async function resolveSourceId(db: Db, slug: string): Promise<string> {
  const [row] = await db
    .select({ id: dataSources.id })
    .from(dataSources)
    .where(eq(dataSources.slug, slug))
    .limit(1);
  if (!row) {
    throw new Error(
      `Data source "${slug}" is not seeded. Run "pnpm db:seed" first.`,
    );
  }
  return row.id;
}

async function getLatestStoredDate(
  db: Db,
  lotteryTypeId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ drawDate: draws.drawDate })
    .from(draws)
    .where(eq(draws.lotteryTypeId, lotteryTypeId))
    .orderBy(sql`${draws.drawDate} desc`)
    .limit(1);
  return row?.drawDate ?? null;
}

export async function syncLottery(
  slug: LotterySlug,
  options: SyncLotteryOptions = {},
): Promise<SyncSummary> {
  const lottery = getLottery(slug);
  if (!lottery) throw new Error(`Unknown lottery: ${slug}`);

  const db = getDb();
  const startedAt = new Date();
  const messages: string[] = [];
  const counters: WriteCounters = {
    inserted: 0,
    updated: 0,
    skipped: 0,
    conflicts: 0,
  };

  let providerSlug: string | null = null;
  let fallbackUsed = false;
  let fetchedCount = 0;
  let syncLogId: string | null = null;
  let status: SyncSummary["status"] = "success";
  let errorMessage: string | null = null;

  let lotteryTypeId: string | null = null;

  try {
    lotteryTypeId = await resolveLotteryTypeId(db, slug);

    const [logRow] = await db
      .insert(syncLogs)
      .values({
        lotteryTypeId,
        startedAt,
        status: "success",
      })
      .returning({ id: syncLogs.id });
    syncLogId = logRow?.id ?? null;

    const providers = getProvidersForLottery(slug);
    if (providers.length === 0) {
      throw new Error(`No provider configured for ${slug}`);
    }

    let allDraws: NormalizedDraw[] = [];
    let lastError: unknown = null;

    for (const [index, provider] of providers.entries()) {
      try {
        options.onProgress?.(`กำลังดึงข้อมูลจาก ${provider.name}`);

        const collected: NormalizedDraw[] = [];

        if (provider.slug === "glo-official") {
          const latest = await provider.fetchLatest(slug, options.signal);
          collected.push(...latest);

          const latestDraw = latest[0];
          if (
            options.fillGaps !== false &&
            latestDraw &&
            lotteryTypeId
          ) {
            const storedLatest = await getLatestStoredDate(db, lotteryTypeId);
            if (storedLatest && storedLatest < latestDraw.drawDate) {
              const from = addDaysIso(storedLatest, 1);
              const to = addDaysIso(latestDraw.drawDate, -1);
              if (from <= to) {
                const gapDraws = await provider.fetchHistory(slug, {
                  from,
                  to,
                  signal: options.signal,
                  delayMs: 300,
                  onProgress: options.onProgress,
                });
                collected.push(...gapDraws);
              }
            }
          }
        } else {
          // Providers with a bounded history endpoint are cheap to poll and
          // let us recover draws missed by an earlier failed sync.
          const history = await provider.fetchHistory(slug, {
            limit: provider.historyLimit ?? 20,
            signal: options.signal,
          });
          collected.push(...history);
        }

        for (const draw of collected) {
          const validation = provider.validateDraw(draw);
          if (!validation.valid) {
            messages.push(
              `ข้อมูลไม่ผ่านการตรวจสอบ (${draw.drawDate}): ${validation.errors.join("; ")}`,
            );
            continue;
          }
        }

        allDraws = collected;
        providerSlug = provider.slug;
        fallbackUsed = index > 0;
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        messages.push(
          `Provider ${provider.slug} ล้มเหลว: ${error instanceof Error ? error.message : String(error)}`,
        );
        options.onProgress?.(
          `Provider ${provider.slug} ล้มเหลว กำลังลองแหล่งข้อมูลสำรอง`,
        );
      }
    }

    if (lastError) throw lastError;
    if (!providerSlug) throw new Error("No provider returned data");

    fetchedCount = allDraws.length;

    if (allDraws.length === 0) {
      status = "skipped";
      messages.push("ไม่พบงวดใหม่จากผู้ให้บริการ");
    }

    const sourceId = await resolveSourceId(db, providerSlug);

    const persisted = await persistDraws(
      db,
      lotteryTypeId,
      sourceId,
      allDraws,
    );
    counters.inserted = persisted.counters.inserted;
    counters.updated = persisted.counters.updated;
    counters.skipped = persisted.counters.skipped;
    counters.conflicts = persisted.counters.conflicts;
    messages.push(...persisted.messages);

    if (counters.conflicts > 0) status = "partial";
    options.onProgress?.(
      `เสร็จสิ้น: เพิ่ม ${counters.inserted}, อัปเดต ${counters.updated}, ข้าม ${counters.skipped}, ขัดแย้ง ${counters.conflicts}`,
    );
  } catch (error) {
    status = "error";
    errorMessage = error instanceof Error ? error.message : String(error);
    messages.push(errorMessage);
  } finally {
    if (syncLogId) {
      await db
        .update(syncLogs)
        .set({
          finishedAt: new Date(),
          status,
          fetchedCount,
          insertedCount: counters.inserted,
          updatedCount: counters.updated,
          skippedCount: counters.skipped,
          conflictCount: counters.conflicts,
          errorMessage,
          metadata: {
            provider: providerSlug,
            fallbackUsed,
            messages: messages.slice(-50),
          },
        })
        .where(eq(syncLogs.id, syncLogId))
        .catch((logError: unknown) => {
          console.error("[sync] failed to update sync log", logError);
        });
    }
  }

  return {
    lotterySlug: slug,
    status,
    provider: providerSlug,
    fallbackUsed,
    fetchedCount,
    insertedCount: counters.inserted,
    updatedCount: counters.updated,
    skippedCount: counters.skipped,
    conflictCount: counters.conflicts,
    errorMessage,
    syncLogId,
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    messages,
  };
}

export async function syncAllLotteries(
  options: SyncLotteryOptions = {},
): Promise<SyncSummary[]> {
  const summaries: SyncSummary[] = [];
  for (const slug of ["thai-government", "lao-lottery"] as const) {
    summaries.push(await syncLottery(slug, options));
  }
  return summaries;
}

export interface SyncLock {
  acquired: boolean;
  release: () => Promise<void>;
}

/**
 * Cross-process mutex backed by a PostgreSQL advisory lock. This prevents
 * concurrent GitHub Actions runs or manual triggers from racing each other.
 */
export async function acquireSyncLock(): Promise<SyncLock> {
  const client = await getPool().connect();
  const result = await client.query<{ locked: boolean }>(
    "select pg_try_advisory_lock(hashtext('kinglotto-sync')) as locked",
  );
  const acquired = result.rows[0]?.locked === true;

  return {
    acquired,
    release: async () => {
      if (acquired) {
        await client
          .query("select pg_advisory_unlock(hashtext('kinglotto-sync'))")
          .catch(() => undefined);
      }
      client.release();
    },
  };
}

export async function getStoredDrawRange(
  lotteryTypeId: string,
): Promise<{ min: string | null; max: string | null; count: number }> {
  const db = getDb();
  const [row] = await db
    .select({
      min: sql<string | null>`min(${draws.drawDate})`,
      max: sql<string | null>`max(${draws.drawDate})`,
      count: sql<number>`count(*)::int`,
    })
    .from(draws)
    .where(eq(draws.lotteryTypeId, lotteryTypeId));
  return {
    min: row?.min ?? null,
    max: row?.max ?? null,
    count: row?.count ?? 0,
  };
}

export async function findStoredDrawByDate(
  lotteryTypeId: string,
  drawDate: string,
) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(draws)
    .where(
      and(eq(draws.lotteryTypeId, lotteryTypeId), eq(draws.drawDate, drawDate)),
    )
    .limit(1);
  return row ?? null;
}

export async function findDrawsInRange(
  lotteryTypeId: string,
  from: string,
  to: string,
) {
  const db = getDb();
  return db
    .select()
    .from(draws)
    .where(
      and(
        eq(draws.lotteryTypeId, lotteryTypeId),
        gte(draws.drawDate, from),
        lte(draws.drawDate, to),
      ),
    )
    .orderBy(draws.drawDate);
}

export { todayInBangkok };

export function validateNormalizedDraw(draw: NormalizedDraw): string[] {
  const errors: string[] = [];

  if (!isValidIsoDate(draw.drawDate)) {
    errors.push(`วันที่ไม่ถูกต้อง: ${draw.drawDate}`);
  }

  const lottery = getLottery(draw.lotterySlug);
  if (!lottery) {
    errors.push(`ประเภทหวยไม่รู้จัก: ${draw.lotterySlug}`);
    return errors;
  }

  if (draw.prizes.length === 0) errors.push("ไม่มีรางวัลในงวดนี้");

  const seen = new Set<string>();
  for (const prize of draw.prizes) {
    if (seen.has(prize.slug)) errors.push(`รางวัลซ้ำ: ${prize.slug}`);
    seen.add(prize.slug);

    const definition = getPrize(draw.lotterySlug, prize.slug);
    if (!definition) {
      errors.push(`ไม่รู้จักประเภทรางวัล: ${prize.slug}`);
      continue;
    }
    for (const number of prize.numbers) {
      if (!new RegExp(`^\\d{${definition.digitCount}}$`).test(number)) {
        errors.push(
          `เลข "${number}" ของ ${prize.slug} ต้องมี ${definition.digitCount} หลัก`,
        );
      }
    }
  }

  return errors;
}

export interface ImportSummary {
  sourceSlug: string;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  conflictCount: number;
  invalidCount: number;
  messages: string[];
  byLottery: Array<{
    lotterySlug: LotterySlug;
    inserted: number;
    updated: number;
    skipped: number;
    conflicts: number;
    syncLogId: string | null;
  }>;
}

/**
 * Persists already-normalized draws (for example from a reviewed CSV/JSON
 * export). It uses the same conflict-safe write path as the sync engine.
 */
export async function importNormalizedDraws(
  draws: NormalizedDraw[],
  sourceSlug = "manual-import",
  options: { onProgress?: (message: string) => void } = {},
): Promise<ImportSummary> {
  const db = getDb();
  const sourceId = await resolveSourceId(db, sourceSlug);

  const grouped = new Map<LotterySlug, NormalizedDraw[]>();
  const invalidMessages: string[] = [];
  let invalidCount = 0;

  for (const draw of draws) {
    const errors = validateNormalizedDraw(draw);
    if (errors.length > 0) {
      invalidCount += 1;
      invalidMessages.push(`${draw.drawDate}: ${errors.join("; ")}`);
      continue;
    }
    const list = grouped.get(draw.lotterySlug) ?? [];
    list.push(draw);
    grouped.set(draw.lotterySlug, list);
  }

  const summary: ImportSummary = {
    sourceSlug,
    insertedCount: 0,
    updatedCount: 0,
    skippedCount: 0,
    conflictCount: 0,
    invalidCount,
    messages: invalidMessages,
    byLottery: [],
  };

  for (const [lotterySlug, lotteryDraws] of grouped) {
    const lotteryTypeId = await resolveLotteryTypeId(db, lotterySlug);
    const startedAt = new Date();

    const [logRow] = await db
      .insert(syncLogs)
      .values({
        lotteryTypeId,
        sourceId,
        startedAt,
        status: "success",
        metadata: { mode: "import", sourceSlug },
      })
      .returning({ id: syncLogs.id });

    const persisted = await persistDraws(
      db,
      lotteryTypeId,
      sourceId,
      lotteryDraws,
    );

    const status =
      persisted.counters.conflicts > 0 ? "partial" : "success";

    if (logRow?.id) {
      await db
        .update(syncLogs)
        .set({
          finishedAt: new Date(),
          status,
          fetchedCount: lotteryDraws.length,
          insertedCount: persisted.counters.inserted,
          updatedCount: persisted.counters.updated,
          skippedCount: persisted.counters.skipped,
          conflictCount: persisted.counters.conflicts,
          metadata: {
            mode: "import",
            sourceSlug,
            messages: persisted.messages.slice(-50),
          },
        })
        .where(eq(syncLogs.id, logRow.id));
    }

    summary.insertedCount += persisted.counters.inserted;
    summary.updatedCount += persisted.counters.updated;
    summary.skippedCount += persisted.counters.skipped;
    summary.conflictCount += persisted.counters.conflicts;
    summary.messages.push(...persisted.messages);
    summary.byLottery.push({
      lotterySlug,
      inserted: persisted.counters.inserted,
      updated: persisted.counters.updated,
      skipped: persisted.counters.skipped,
      conflicts: persisted.counters.conflicts,
      syncLogId: logRow?.id ?? null,
    });

    options.onProgress?.(
      `${lotterySlug}: เพิ่ม ${persisted.counters.inserted}, อัปเดต ${persisted.counters.updated}, ข้าม ${persisted.counters.skipped}, ขัดแย้ง ${persisted.counters.conflicts}`,
    );
  }

  return summary;
}
