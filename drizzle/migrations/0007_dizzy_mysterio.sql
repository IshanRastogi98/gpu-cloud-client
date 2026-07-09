ALTER TABLE "containers" DROP CONSTRAINT "containers_container_name_unique";--> statement-breakpoint
ALTER TABLE "containers" ALTER COLUMN "status" SET DEFAULT 'booting';--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "container_id" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "tunnel_url" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "jupyter_token" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "started_at" timestamp with time zone DEFAULT now();--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "stopped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "warning_sent" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "used_compute_minutes" integer DEFAULT 0;--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_container_per_user" ON "containers" USING btree ("email") WHERE "containers"."status" IN ('booting', 'running');--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "container_name";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "gpu";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "created_at";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "total_hours";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "last_started";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "hourly_rate";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "total_bill";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "bill_paid";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "jupyter_port";