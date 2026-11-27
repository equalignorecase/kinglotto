import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const sourceKindEnum = pgEnum("source_kind", [
  "official",
  "public",
  "manual",
]);

export const drawStatusEnum = pgEnum("draw_status", [
  "provisional",
  "confirmed",
]);

export const syncStatusEnum = pgEnum("sync_status", [
  "success",
  "partial",
  "error",
  "skipped",
]);

export const lotteryTypes = pgTable("lottery_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  nameTh: text("name_th").notNull(),
  nameEn: text("name_en").notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const dataSources = pgTable("data_sources", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: sourceKindEnum("kind").notNull(),
  baseUrl: text("base_url").notNull(),
  attributionText: text("attribution_text").notNull(),
  attributionUrl: text("attribution_url").notNull(),
  license: text("license"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const draws = pgTable(
  "draws",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotteryTypeId: uuid("lottery_type_id")
      .notNull()
      .references(() => lotteryTypes.id, { onDelete: "restrict" }),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => dataSources.id, { onDelete: "restrict" }),
    drawDate: date("draw_date", { mode: "string" }).notNull(),
    drawIdentifier: text("draw_identifier").notNull().default(""),
    sourceRef: text("source_ref"),
    status: drawStatusEnum("status").notNull().default("provisional"),
    rawResponse: jsonb("raw_response"),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("draws_lottery_date_uq").on(
      table.lotteryTypeId,
      table.drawDate,
    ),
    index("draws_lottery_date_idx").on(
      table.lotteryTypeId,
      table.drawDate.desc(),
    ),
    index("draws_status_idx").on(table.status),
  ],
);

export const drawPrizes = pgTable(
  "draw_prizes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    drawId: uuid("draw_id")
      .notNull()
      .references(() => draws.id, { onDelete: "cascade" }),
    prizeSlug: text("prize_slug").notNull(),
    prizeName: text("prize_name").notNull(),
    amount: text("amount"),
    digitCount: integer("digit_count").notNull(),
    numbers: jsonb("numbers").$type<string[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("draw_prizes_draw_prize_uq").on(table.drawId, table.prizeSlug),
    index("draw_prizes_draw_idx").on(table.drawId),
    index("draw_prizes_slug_idx").on(table.prizeSlug),
  ],
);

export const dataConflicts = pgTable(
  "data_conflicts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    drawId: uuid("draw_id")
      .notNull()
      .references(() => draws.id, { onDelete: "cascade" }),
    incomingSourceId: uuid("incoming_source_id")
      .notNull()
      .references(() => dataSources.id, { onDelete: "restrict" }),
    reason: text("reason").notNull(),
    existingPrizes: jsonb("existing_prizes"),
    incomingPrizes: jsonb("incoming_prizes"),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("data_conflicts_draw_idx").on(table.drawId),
    index("data_conflicts_created_idx").on(table.createdAt.desc()),
  ],
);

export const syncLogs = pgTable(
  "sync_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id").references(() => dataSources.id, {
      onDelete: "set null",
    }),
    lotteryTypeId: uuid("lottery_type_id").references(() => lotteryTypes.id, {
      onDelete: "set null",
    }),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: syncStatusEnum("status").notNull().default("success"),
    fetchedCount: integer("fetched_count").notNull().default(0),
    insertedCount: integer("inserted_count").notNull().default(0),
    updatedCount: integer("updated_count").notNull().default(0),
    skippedCount: integer("skipped_count").notNull().default(0),
    conflictCount: integer("conflict_count").notNull().default(0),
    errorMessage: text("error_message"),
    metadata: jsonb("metadata"),
  },
  (table) => [
    index("sync_logs_started_idx").on(table.startedAt.desc()),
    index("sync_logs_lottery_idx").on(table.lotteryTypeId, table.startedAt.desc()),
  ],
);

export const backtestRuns = pgTable(
  "backtest_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotteryTypeId: uuid("lottery_type_id")
      .notNull()
      .references(() => lotteryTypes.id, { onDelete: "restrict" }),
    prizeSlug: text("prize_slug").notNull(),
    strategy: text("strategy").notNull(),
    seed: text("seed").notNull(),
    trainingWindow: integer("training_window").notNull(),
    evaluationDraws: integer("evaluation_draws").notNull(),
    selectionSize: integer("selection_size").notNull(),
    sampleSize: integer("sample_size").notNull(),
    hitRate: text("hit_rate").notNull(),
    expectedHitRate: text("expected_hit_rate").notNull(),
    params: jsonb("params").notNull(),
    result: jsonb("result").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("backtest_runs_created_idx").on(table.createdAt.desc()),
    index("backtest_runs_lottery_idx").on(
      table.lotteryTypeId,
      table.prizeSlug,
      table.createdAt.desc(),
    ),
  ],
);

export const lotteryTypesRelations = relations(lotteryTypes, ({ many }) => ({
  draws: many(draws),
  syncLogs: many(syncLogs),
  backtestRuns: many(backtestRuns),
}));

export const dataSourcesRelations = relations(dataSources, ({ many }) => ({
  draws: many(draws),
  syncLogs: many(syncLogs),
  conflicts: many(dataConflicts),
}));

export const drawsRelations = relations(draws, ({ one, many }) => ({
  lotteryType: one(lotteryTypes, {
    fields: [draws.lotteryTypeId],
    references: [lotteryTypes.id],
  }),
  source: one(dataSources, {
    fields: [draws.sourceId],
    references: [dataSources.id],
  }),
  prizes: many(drawPrizes),
  conflicts: many(dataConflicts),
}));

export const drawPrizesRelations = relations(drawPrizes, ({ one }) => ({
  draw: one(draws, {
    fields: [drawPrizes.drawId],
    references: [draws.id],
  }),
}));

export const dataConflictsRelations = relations(dataConflicts, ({ one }) => ({
  draw: one(draws, {
    fields: [dataConflicts.drawId],
    references: [draws.id],
  }),
  incomingSource: one(dataSources, {
    fields: [dataConflicts.incomingSourceId],
    references: [dataSources.id],
  }),
}));

export const syncLogsRelations = relations(syncLogs, ({ one }) => ({
  source: one(dataSources, {
    fields: [syncLogs.sourceId],
    references: [dataSources.id],
  }),
  lotteryType: one(lotteryTypes, {
    fields: [syncLogs.lotteryTypeId],
    references: [lotteryTypes.id],
  }),
}));

export const backtestRunsRelations = relations(backtestRuns, ({ one }) => ({
  lotteryType: one(lotteryTypes, {
    fields: [backtestRuns.lotteryTypeId],
    references: [lotteryTypes.id],
  }),
}));

export type LotteryTypeRow = typeof lotteryTypes.$inferSelect;
export type DrawRow = typeof draws.$inferSelect;
export type DrawPrizeRow = typeof drawPrizes.$inferSelect;
export type DataSourceRow = typeof dataSources.$inferSelect;
export type SyncLogRow = typeof syncLogs.$inferSelect;
export type DataConflictRow = typeof dataConflicts.$inferSelect;
export type BacktestRunRow = typeof backtestRuns.$inferSelect;
