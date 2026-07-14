CREATE TABLE "wallet_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"type" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"related_invoice_id" integer,
	"razorpay_order_id" text,
	"razorpay_payment_id" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "containers" RENAME COLUMN "created_at" TO "started_at";--> statement-breakpoint
ALTER TABLE "containers" DROP CONSTRAINT "containers_container_name_unique";--> statement-breakpoint
ALTER TABLE "containers" ALTER COLUMN "status" SET DEFAULT 'booting';--> statement-breakpoint
ALTER TABLE "container_history" ADD COLUMN "container_id" integer;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "host_id" integer;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "container_id" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "gpu_id" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "tunnel_url" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "jupyter_token" text;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "stopped_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "warning_sent" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "containers" ADD COLUMN "session_ended_notified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "container_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "used_compute_minutes" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "credits_balance_cents" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_related_invoice_id_invoices_id_fk" FOREIGN KEY ("related_invoice_id") REFERENCES "public"."invoices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "unique_razorpay_payment_id" ON "wallet_transactions" USING btree ("razorpay_payment_id") WHERE "wallet_transactions"."razorpay_payment_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "container_history" ADD CONSTRAINT "container_history_container_id_containers_id_fk" FOREIGN KEY ("container_id") REFERENCES "public"."containers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "containers" ADD CONSTRAINT "containers_host_id_host_nodes_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."host_nodes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_container_id_containers_id_fk" FOREIGN KEY ("container_id") REFERENCES "public"."containers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_container_per_user" ON "containers" USING btree ("email") WHERE "containers"."status" IN ('booting', 'running');--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "container_name";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "gpu";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "total_hours";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "last_started";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "hourly_rate";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "total_bill";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "bill_paid";--> statement-breakpoint
ALTER TABLE "containers" DROP COLUMN "jupyter_port";--> statement-breakpoint
ALTER TABLE "host_nodes" DROP COLUMN "cores";