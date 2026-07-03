CREATE TABLE "container_history" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text,
	"container_name" text,
	"gpu" text,
	"total_hours" real,
	"total_bill" real,
	"deleted_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "containers" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"container_name" text NOT NULL,
	"gpu" text,
	"status" text DEFAULT 'running',
	"created_at" timestamp DEFAULT now(),
	"total_hours" real DEFAULT 0,
	"last_started" timestamp,
	"hourly_rate" real,
	"total_bill" real DEFAULT 0,
	"bill_paid" integer DEFAULT 0,
	"jupyter_port" integer,
	CONSTRAINT "containers_container_name_unique" UNIQUE("container_name")
);
--> statement-breakpoint
CREATE TABLE "host_nodes" (
	"id" serial PRIMARY KEY NOT NULL,
	"tunnel_url" text NOT NULL,
	"gpu_name" text,
	"vram_mb" integer,
	"cores" integer,
	"status" text DEFAULT 'online',
	"last_seen" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text,
	"container_name" text,
	"gpu" text,
	"usage_hours" real,
	"hourly_rate" real,
	"bill_amount" real,
	"status" text DEFAULT 'unpaid',
	"created_at" timestamp DEFAULT now(),
	"paid_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"job_name" text,
	"job_type" text,
	"input_url" text,
	"output_url" text,
	"status" text DEFAULT 'queued',
	"progress" integer DEFAULT 0,
	"queue_progress" integer DEFAULT 0,
	"validation_progress" integer DEFAULT 0,
	"gpu_progress" integer DEFAULT 0,
	"render_progress" integer DEFAULT 0,
	"packaging_progress" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "storage_usage" (
	"email" text PRIMARY KEY NOT NULL,
	"used_bytes" real DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password" text,
	"provider" text DEFAULT 'credentials',
	"is_verified" boolean DEFAULT false,
	"verify_code" text,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
