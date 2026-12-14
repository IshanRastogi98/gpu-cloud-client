CREATE TABLE "upload_grants" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"email" text NOT NULL,
	"file_key" text NOT NULL,
	"claimed_size_bytes" bigint NOT NULL,
	"verified_size_bytes" bigint,
	"consumed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "upload_grants_file_key_unique" UNIQUE("file_key")
);
--> statement-breakpoint
CREATE TABLE "used_jtis" (
	"jti" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
DROP INDEX "one_active_container_per_user";--> statement-breakpoint
ALTER TABLE "jobs" ALTER COLUMN "file_size" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "storage_usage" ALTER COLUMN "uploads_used_bytes" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "storage_usage" ALTER COLUMN "results_used_bytes" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "storage_usage" ALTER COLUMN "general_used_bytes" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "container_history" ADD COLUMN "duration_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "container_history" ADD COLUMN "cost_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "running_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "stop_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "amount_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
UPDATE "invoices" SET "amount_paise" = ROUND(("bill_amount"::numeric) * 100)::integer WHERE "bill_amount" IS NOT NULL;--> statement-breakpoint
UPDATE "container_history" SET "cost_paise" = ROUND(("total_bill"::numeric) * 100)::integer, "duration_minutes" = GREATEST(0, ROUND(("total_hours"::numeric) * 60)::integer) WHERE "total_bill" IS NOT NULL;--> statement-breakpoint
UPDATE "containers" SET "running_at" = "started_at" WHERE "status" = 'running' AND "running_at" IS NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "input_deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "verify_code_attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "session_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "debt_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "upload_grants" ADD CONSTRAINT "upload_grants_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_history" ADD CONSTRAINT "container_history_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "containers" ADD CONSTRAINT "containers_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "storage_usage" ADD CONSTRAINT "storage_usage_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_email_users_email_fk" FOREIGN KEY ("email") REFERENCES "public"."users"("email") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "unique_active_job_input_url" ON "jobs" USING btree ("input_url") WHERE "jobs"."input_url" IS NOT NULL AND "jobs"."status" NOT IN ('cancelled', 'failed');--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_idx" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_container_per_user" ON "containers" USING btree ("email") WHERE "containers"."status" IN ('booting', 'running', 'stopping');