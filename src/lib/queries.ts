import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
} from "drizzle-orm";
import { getDb } from "@/db";
import {
  backtestRuns,
  dataConflicts,
  dataSources,
  drawPrizes,
  draws,
  lotteryTypes,
  syncLogs,
} from "@/db/schema";
import { LOTTERY_LIST, type LotterySlug } from "@/lib/lotteries";
import type { BacktestResult } from "@/lib/analytics/backtest";
import type { DrawNumbers } from "@/lib/analytics/types";
import { addDaysIso } from "@/lib/utils";

export interface PrizeRecord {
  slug: string;
  nameTh: string;
  amount: string | null;
  digitCount: number;
  numbers: string[];
}

export interface DrawRecord {
  id: string;
  lotterySlug: string;
  lotteryNameTh: string;
  drawDate: string;
  drawIdentifier: string;
  status: "provisional" | "confirmed";
  sourceSlug: string;
  sourceName: string;
  fetchedAt: string;
  prizes: PrizeRecord[];
}

export interface DrawListFilters {
  lotterySlug: LotterySlug;
  from?: string;
  to?: string;
  prizeSlug?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function getLotteryTypeRow(slug: LotterySlug) {
  const db = getDb();
  const [row] = await db
    .select()
    .from(lotteryTypes)
    .where(eq(lotteryTypes.slug, slug))
    .limit(1);
  return row ?? null;
}

export async function listLotteryTypeRows() {
  return getDb().select().from(lotteryTypes).orderBy(asc(lotteryTypes.slug));
}

export async function listDataSources() {
  return getDb().select().from(dataSources).orderBy(asc(dataSources.slug));
}

async function attachPrizes(
  rows: Array<{
    id: string;
    drawDate: string;
    drawIdentifier: string;
    status: "provisional" | "confirmed";
    fetchedAt: Date;
    lotterySlug: string;
    lotteryNameTh: string;
    sourceSlug: string;
    sourceName: string;
  }>,
): Promise<DrawRecord[]> {
  if (rows.length === 0) return [];
  const db = getDb();
  const prizeRows = await db
    .select({
      drawId: drawPrizes.drawId,
      slug: drawPrizes.prizeSlug,
      nameTh: drawPrizes.prizeName,
      amount: drawPrizes.amount,
      digitCount: drawPrizes.digitCount,
      numbers: drawPrizes.numbers,
    })
    .from(drawPrizes)
    .where(
      inArray(
        drawPrizes.drawId,
        rows.map((row) => row.id),
      ),
    );

  const byDraw = new Map<string, PrizeRecord[]>();
  for (const prize of prizeRows) {
    const list = byDraw.get(prize.drawId) ?? [];
    list.push({
      slug: prize.slug,
      nameTh: prize.nameTh,
      amount: prize.amount,
      digitCount: prize.digitCount,
      numbers: prize.numbers,
    });
    byDraw.set(prize.drawId, list);
  }

  const lotteryOrder = new Map(
    LOTTERY_LIST.flatMap((lottery) =>
      lottery.prizes.map((prize, index) => [
        `${lottery.slug}:${prize.slug}`,
        index,
      ]),
    ),
  );

  return rows.map((row) => ({
    id: row.id,
    lotterySlug: row.lotterySlug,
    lotteryNameTh: row.lotteryNameTh,
    drawDate: row.drawDate,
    drawIdentifier: row.drawIdentifier,
    status: row.status,
    sourceSlug: row.sourceSlug,
    sourceName: row.sourceName,
    fetchedAt: row.fetchedAt.toISOString(),
    prizes: (byDraw.get(row.id) ?? []).sort(
      (a, b) =>
        (lotteryOrder.get(`${row.lotterySlug}:${a.slug}`) ?? 99) -
        (lotteryOrder.get(`${row.lotterySlug}:${b.slug}`) ?? 99),
    ),
  }));
}

export async function getLatestDraws(): Promise<DrawRecord[]> {
  const db = getDb();
  const results: DrawRecord[] = [];

  for (const lottery of LOTTERY_LIST) {
    const [row] = await db
      .select({
        id: draws.id,
        drawDate: draws.drawDate,
        drawIdentifier: draws.drawIdentifier,
        status: draws.status,
        fetchedAt: draws.fetchedAt,
        lotterySlug: lotteryTypes.slug,
        lotteryNameTh: lotteryTypes.nameTh,
        sourceSlug: dataSources.slug,
        sourceName: dataSources.name,
      })
      .from(draws)
      .innerJoin(lotteryTypes, eq(draws.lotteryTypeId, lotteryTypes.id))
      .innerJoin(dataSources, eq(draws.sourceId, dataSources.id))
      .where(eq(lotteryTypes.slug, lottery.slug))
      .orderBy(desc(draws.drawDate))
      .limit(1);

    if (row) {
      const [withPrizes] = await attachPrizes([row]);
      if (withPrizes) results.push(withPrizes);
    }
  }

  return results;
}

export async function getLatestDraw(
  lotterySlug: LotterySlug,
): Promise<DrawRecord | null> {
  const db = getDb();
  const [row] = await db
    .select({
      id: draws.id,
      drawDate: draws.drawDate,
      drawIdentifier: draws.drawIdentifier,
      status: draws.status,
      fetchedAt: draws.fetchedAt,
      lotterySlug: lotteryTypes.slug,
      lotteryNameTh: lotteryTypes.nameTh,
      sourceSlug: dataSources.slug,
      sourceName: dataSources.name,
    })
    .from(draws)
    .innerJoin(lotteryTypes, eq(draws.lotteryTypeId, lotteryTypes.id))
    .innerJoin(dataSources, eq(draws.sourceId, dataSources.id))
    .where(eq(lotteryTypes.slug, lotterySlug))
    .orderBy(desc(draws.drawDate))
    .limit(1);

  if (!row) return null;
  const [withPrizes] = await attachPrizes([row]);
  return withPrizes ?? null;
}

export async function listDraws(filters: DrawListFilters): Promise<{
  rows: DrawRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(filters.lotterySlug);
  if (!lottery) {
    return { rows: [], total: 0, page: 1, pageSize: 20, totalPages: 0 };
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.max(1, Math.min(filters.pageSize ?? 20, 100));

  const conditions = [eq(draws.lotteryTypeId, lottery.id)];

  if (filters.from) conditions.push(gte(draws.drawDate, filters.from));
  if (filters.to) conditions.push(lte(draws.drawDate, filters.to));

  if (filters.prizeSlug) {
    conditions.push(
      sql`EXISTS (SELECT 1 FROM draw_prizes dp WHERE dp.draw_id = ${draws.id} AND dp.prize_slug = ${filters.prizeSlug})`,
    );
  }

  if (filters.search?.trim()) {
    const pattern = `%${filters.search.trim()}%`;
    conditions.push(
      sql`EXISTS (SELECT 1 FROM draw_prizes dp WHERE dp.draw_id = ${draws.id} AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(dp.numbers) AS n WHERE n LIKE ${pattern}))`,
    );
  }

  const where = and(...conditions);

  const [countRow] = await db
    .select({ total: count() })
    .from(draws)
    .where(where);

  const total = Number(countRow?.total ?? 0);

  const rows = await db
    .select({
      id: draws.id,
      drawDate: draws.drawDate,
      drawIdentifier: draws.drawIdentifier,
      status: draws.status,
      fetchedAt: draws.fetchedAt,
      lotterySlug: lotteryTypes.slug,
      lotteryNameTh: lotteryTypes.nameTh,
      sourceSlug: dataSources.slug,
      sourceName: dataSources.name,
    })
    .from(draws)
    .innerJoin(lotteryTypes, eq(draws.lotteryTypeId, lotteryTypes.id))
    .innerJoin(dataSources, eq(draws.sourceId, dataSources.id))
    .where(where)
    .orderBy(desc(draws.drawDate))
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return {
    rows: await attachPrizes(rows),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export interface SeriesOptions {
  from?: string;
  to?: string;
  latest?: number;
}

export async function getPrizeSeries(
  lotterySlug: LotterySlug,
  prizeSlug: string,
  options: SeriesOptions = {},
): Promise<DrawNumbers[]> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(lotterySlug);
  if (!lottery) return [];

  const conditions = [
    eq(draws.lotteryTypeId, lottery.id),
    eq(drawPrizes.prizeSlug, prizeSlug),
  ];

  if (options.from) conditions.push(gte(draws.drawDate, options.from));
  if (options.to) conditions.push(lte(draws.drawDate, options.to));

  const base = db
    .select({
      drawDate: draws.drawDate,
      drawIdentifier: draws.drawIdentifier,
      numbers: drawPrizes.numbers,
    })
    .from(draws)
    .innerJoin(drawPrizes, eq(drawPrizes.drawId, draws.id))
    .where(and(...conditions));

  const rows =
    options.latest && options.latest > 0
      ? await base.orderBy(desc(draws.drawDate)).limit(options.latest)
      : await base.orderBy(asc(draws.drawDate));

  const mapped = rows.map((row) => ({
    drawDate: row.drawDate,
    drawIdentifier: row.drawIdentifier,
    numbers: row.numbers,
  }));

  return options.latest ? mapped.reverse() : mapped;
}

export async function getAllPrizeSeries(
  lotterySlug: LotterySlug,
): Promise<Record<string, DrawNumbers[]>> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(lotterySlug);
  if (!lottery) return {};

  const rows = await db
    .select({
      drawDate: draws.drawDate,
      drawIdentifier: draws.drawIdentifier,
      prizeSlug: drawPrizes.prizeSlug,
      numbers: drawPrizes.numbers,
    })
    .from(draws)
    .innerJoin(drawPrizes, eq(drawPrizes.drawId, draws.id))
    .where(eq(draws.lotteryTypeId, lottery.id))
    .orderBy(asc(draws.drawDate));

  const result: Record<string, DrawNumbers[]> = {};
  for (const row of rows) {
    const list = result[row.prizeSlug] ?? [];
    list.push({
      drawDate: row.drawDate,
      drawIdentifier: row.drawIdentifier,
      numbers: row.numbers,
    });
    result[row.prizeSlug] = list;
  }
  return result;
}

export interface DatasetSummary {
  lotterySlug: string;
  lotteryNameTh: string;
  drawCount: number;
  numberCount: number;
  from: string | null;
  to: string | null;
  lastFetchedAt: string | null;
  confirmedCount: number;
  provisionalCount: number;
}

export async function getDatasetSummary(
  lotterySlug: LotterySlug,
): Promise<DatasetSummary | null> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(lotterySlug);
  if (!lottery) return null;

  const [row] = await db
    .select({
      drawCount: count(draws.id),
      from: sql<string | null>`min(${draws.drawDate})`,
      to: sql<string | null>`max(${draws.drawDate})`,
      lastFetchedAt: sql<Date | null>`max(${draws.fetchedAt})`,
      confirmedCount: sql<number>`count(*) filter (where ${draws.status} = 'confirmed')::int`,
      provisionalCount: sql<number>`count(*) filter (where ${draws.status} = 'provisional')::int`,
    })
    .from(draws)
    .where(eq(draws.lotteryTypeId, lottery.id));

  const [numberRow] = await db
    .select({ numberCount: sql<number>`count(*)::int` })
    .from(drawPrizes)
    .innerJoin(draws, eq(drawPrizes.drawId, draws.id))
    .where(eq(draws.lotteryTypeId, lottery.id));

  return {
    lotterySlug,
    lotteryNameTh: lottery.nameTh,
    drawCount: Number(row?.drawCount ?? 0),
    numberCount: Number(numberRow?.numberCount ?? 0),
    from: row?.from ?? null,
    to: row?.to ?? null,
    lastFetchedAt: row?.lastFetchedAt
      ? new Date(row.lastFetchedAt).toISOString()
      : null,
    confirmedCount: Number(row?.confirmedCount ?? 0),
    provisionalCount: Number(row?.provisionalCount ?? 0),
  };
}

export interface SyncLogRecord {
  id: string;
  sourceSlug: string | null;
  lotterySlug: string | null;
  startedAt: string;
  finishedAt: string | null;
  status: "success" | "partial" | "error" | "skipped";
  fetchedCount: number;
  insertedCount: number;
  updatedCount: number;
  skippedCount: number;
  conflictCount: number;
  errorMessage: string | null;
  metadata: unknown;
}

export async function getSyncLogs(limit = 20): Promise<SyncLogRecord[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: syncLogs.id,
      sourceSlug: dataSources.slug,
      lotterySlug: lotteryTypes.slug,
      startedAt: syncLogs.startedAt,
      finishedAt: syncLogs.finishedAt,
      status: syncLogs.status,
      fetchedCount: syncLogs.fetchedCount,
      insertedCount: syncLogs.insertedCount,
      updatedCount: syncLogs.updatedCount,
      skippedCount: syncLogs.skippedCount,
      conflictCount: syncLogs.conflictCount,
      errorMessage: syncLogs.errorMessage,
      metadata: syncLogs.metadata,
    })
    .from(syncLogs)
    .leftJoin(dataSources, eq(syncLogs.sourceId, dataSources.id))
    .leftJoin(lotteryTypes, eq(syncLogs.lotteryTypeId, lotteryTypes.id))
    .orderBy(desc(syncLogs.startedAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
  }));
}

export interface ConflictRecord {
  id: string;
  drawDate: string;
  lotterySlug: string;
  incomingSourceSlug: string;
  reason: string;
  resolved: boolean;
  createdAt: string;
  existingPrizes: unknown;
  incomingPrizes: unknown;
}

export async function getConflicts(limit = 20): Promise<ConflictRecord[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: dataConflicts.id,
      drawDate: draws.drawDate,
      lotterySlug: lotteryTypes.slug,
      incomingSourceSlug: dataSources.slug,
      reason: dataConflicts.reason,
      resolved: dataConflicts.resolved,
      createdAt: dataConflicts.createdAt,
      existingPrizes: dataConflicts.existingPrizes,
      incomingPrizes: dataConflicts.incomingPrizes,
    })
    .from(dataConflicts)
    .innerJoin(draws, eq(dataConflicts.drawId, draws.id))
    .innerJoin(lotteryTypes, eq(draws.lotteryTypeId, lotteryTypes.id))
    .innerJoin(
      dataSources,
      eq(dataConflicts.incomingSourceId, dataSources.id),
    )
    .orderBy(desc(dataConflicts.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export interface DataGap {
  afterDate: string;
  beforeDate: string;
  days: number;
  expectedIntervalDays: number;
}

export interface LotteryHealth {
  summary: DatasetSummary | null;
  lastSync: SyncLogRecord | null;
  gaps: DataGap[];
  conflictCount: number;
  status: "healthy" | "warning" | "error" | "empty";
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

export async function computeGaps(
  lotterySlug: LotterySlug,
): Promise<DataGap[]> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(lotterySlug);
  if (!lottery) return [];

  const rows = await db
    .select({ drawDate: draws.drawDate })
    .from(draws)
    .where(eq(draws.lotteryTypeId, lottery.id))
    .orderBy(asc(draws.drawDate));

  const dates = rows.map((row) => row.drawDate);
  if (dates.length < 3) return [];

  const intervals: number[] = [];
  for (let index = 1; index < dates.length; index += 1) {
    const previous = dates[index - 1];
    const current = dates[index];
    if (!previous || !current) continue;
    intervals.push(daysBetween(previous, current));
  }

  const expected = median(intervals);
  const threshold = Math.max(expected * 2.5, 5);

  const gaps: DataGap[] = [];
  for (let index = 1; index < dates.length; index += 1) {
    const previous = dates[index - 1];
    const current = dates[index];
    if (!previous || !current) continue;
    const days = daysBetween(previous, current);
    if (days > threshold) {
      gaps.push({
        afterDate: previous,
        beforeDate: current,
        days,
        expectedIntervalDays: expected,
      });
    }
  }

  return gaps;
}

export async function getDataHealth(): Promise<LotteryHealth[]> {
  const results: LotteryHealth[] = [];

  for (const lottery of LOTTERY_LIST) {
    const summary = await getDatasetSummary(lottery.slug);
    const logs = await getSyncLogs(50);
    const lastSync =
      logs.find((log) => log.lotterySlug === lottery.slug) ?? null;
    const gaps = await computeGaps(lottery.slug);

    const db = getDb();
    const lotteryRow = await getLotteryTypeRow(lottery.slug);
    let conflictCount = 0;
    if (lotteryRow) {
      const [row] = await db
        .select({ total: count() })
        .from(dataConflicts)
        .innerJoin(draws, eq(dataConflicts.drawId, draws.id))
        .where(eq(draws.lotteryTypeId, lotteryRow.id));
      conflictCount = Number(row?.total ?? 0);
    }

    let status: LotteryHealth["status"] = "healthy";
    if (!summary || summary.drawCount === 0) status = "empty";
    else if (lastSync?.status === "error") status = "error";
    else if (gaps.length > 0 || conflictCount > 0) status = "warning";

    results.push({
      summary,
      lastSync,
      gaps,
      conflictCount,
      status,
    });
  }

  return results;
}

export interface SaveBacktestInput {
  lotterySlug: LotterySlug;
  result: BacktestResult;
}

export async function saveBacktestRun({
  lotterySlug,
  result,
}: SaveBacktestInput): Promise<string | null> {
  const db = getDb();
  const lottery = await getLotteryTypeRow(lotterySlug);
  if (!lottery) return null;

  const [row] = await db
    .insert(backtestRuns)
    .values({
      lotteryTypeId: lottery.id,
      prizeSlug: result.params.prizeSlug,
      strategy: result.params.strategy,
      seed: result.params.seed,
      trainingWindow: result.params.trainingWindow,
      evaluationDraws: result.evaluationDraws,
      selectionSize: result.params.selectionSize,
      sampleSize: result.evaluationDraws,
      hitRate: result.hitRate.toFixed(6),
      expectedHitRate: result.expectedHitRate.toFixed(6),
      params: result.params,
      result,
    })
    .returning({ id: backtestRuns.id });

  return row?.id ?? null;
}

export async function getRecentBacktests(limit = 10) {
  const db = getDb();
  const rows = await db
    .select({
      id: backtestRuns.id,
      lotterySlug: lotteryTypes.slug,
      prizeSlug: backtestRuns.prizeSlug,
      strategy: backtestRuns.strategy,
      seed: backtestRuns.seed,
      trainingWindow: backtestRuns.trainingWindow,
      evaluationDraws: backtestRuns.evaluationDraws,
      selectionSize: backtestRuns.selectionSize,
      hitRate: backtestRuns.hitRate,
      expectedHitRate: backtestRuns.expectedHitRate,
      createdAt: backtestRuns.createdAt,
    })
    .from(backtestRuns)
    .innerJoin(lotteryTypes, eq(backtestRuns.lotteryTypeId, lotteryTypes.id))
    .orderBy(desc(backtestRuns.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export function expectedDrawGap(days: number): string {
  return addDaysIso(new Date().toISOString().slice(0, 10), days);
}
