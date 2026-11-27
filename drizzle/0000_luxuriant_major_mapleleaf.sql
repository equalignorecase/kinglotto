CREATE TYPE "public"."draw_status" AS ENUM('provisional', 'confirmed');--> statement-breakpoint
CREATE TYPE "public"."source_kind" AS ENUM('official', 'public', 'manual');--> statement-breakpoint
CREATE TYPE "public"."sync_status" AS ENUM('success', 'partial', 'error', 'skipped');--> statement-breakpoint
CREATE TABLE "backtest_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lottery_type_id" uuid NOT NULL,
	"prize_slug" text NOT NULL,
	"strategy" text NOT NULL,
	"seed" text NOT NULL,
	"training_window" integer NOT NULL,
	"evaluation_draws" integer NOT NULL,
	"selection_size" integer NOT NULL,
	"sample_size" integer NOT NULL,
	"hit_rate" text NOT NULL,
	"expected_hit_rate" text NOT NULL,
	"params" jsonb NOT NULL,
	"result" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_conflicts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"draw_id" uuid NOT NULL,
	"incoming_source_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"existing_prizes" jsonb,
	"incoming_prizes" jsonb,
	"resolved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" "source_kind" NOT NULL,
	"base_url" text NOT NULL,
	"attribution_text" text NOT NULL,
	"attribution_url" text NOT NULL,
	"license" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "data_sources_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "draw_prizes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"draw_id" uuid NOT NULL,
	"prize_slug" text NOT NULL,
	"prize_name" text NOT NULL,
	"amount" text,
	"digit_count" integer NOT NULL,
	"numbers" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "draws" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lottery_type_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"draw_date" date NOT NULL,
	"draw_identifier" text DEFAULT '' NOT NULL,
	"source_ref" text,
	"status" "draw_status" DEFAULT 'provisional' NOT NULL,
	"raw_response" jsonb,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lottery_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lottery_types_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "sync_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid,
	"lottery_type_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" "sync_status" DEFAULT 'success' NOT NULL,
	"fetched_count" integer DEFAULT 0 NOT NULL,
	"inserted_count" integer DEFAULT 0 NOT NULL,
	"updated_count" integer DEFAULT 0 NOT NULL,
	"skipped_count" integer DEFAULT 0 NOT NULL,
	"conflict_count" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"metadata" jsonb
);
--> statement-breakpoint
ALTER TABLE "backtest_runs" ADD CONSTRAINT "backtest_runs_lottery_type_id_lottery_types_id_fk" FOREIGN KEY ("lottery_type_id") REFERENCES "public"."lottery_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_conflicts" ADD CONSTRAINT "data_conflicts_draw_id_draws_id_fk" FOREIGN KEY ("draw_id") REFERENCES "public"."draws"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_conflicts" ADD CONSTRAINT "data_conflicts_incoming_source_id_data_sources_id_fk" FOREIGN KEY ("incoming_source_id") REFERENCES "public"."data_sources"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draw_prizes" ADD CONSTRAINT "draw_prizes_draw_id_draws_id_fk" FOREIGN KEY ("draw_id") REFERENCES "public"."draws"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draws" ADD CONSTRAINT "draws_lottery_type_id_lottery_types_id_fk" FOREIGN KEY ("lottery_type_id") REFERENCES "public"."lottery_types"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draws" ADD CONSTRAINT "draws_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_logs" ADD CONSTRAINT "sync_logs_source_id_data_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."data_sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_logs" ADD CONSTRAINT "sync_logs_lottery_type_id_lottery_types_id_fk" FOREIGN KEY ("lottery_type_id") REFERENCES "public"."lottery_types"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "backtest_runs_created_idx" ON "backtest_runs" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "backtest_runs_lottery_idx" ON "backtest_runs" USING btree ("lottery_type_id","prize_slug","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "data_conflicts_draw_idx" ON "data_conflicts" USING btree ("draw_id");--> statement-breakpoint
CREATE INDEX "data_conflicts_created_idx" ON "data_conflicts" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "draw_prizes_draw_prize_uq" ON "draw_prizes" USING btree ("draw_id","prize_slug");--> statement-breakpoint
CREATE INDEX "draw_prizes_draw_idx" ON "draw_prizes" USING btree ("draw_id");--> statement-breakpoint
CREATE INDEX "draw_prizes_slug_idx" ON "draw_prizes" USING btree ("prize_slug");--> statement-breakpoint
CREATE UNIQUE INDEX "draws_lottery_date_uq" ON "draws" USING btree ("lottery_type_id","draw_date");--> statement-breakpoint
CREATE INDEX "draws_lottery_date_idx" ON "draws" USING btree ("lottery_type_id","draw_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "draws_status_idx" ON "draws" USING btree ("status");--> statement-breakpoint
CREATE INDEX "sync_logs_started_idx" ON "sync_logs" USING btree ("started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sync_logs_lottery_idx" ON "sync_logs" USING btree ("lottery_type_id","started_at" DESC NULLS LAST);