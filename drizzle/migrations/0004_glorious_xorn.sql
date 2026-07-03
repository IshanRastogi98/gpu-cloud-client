ALTER TABLE "storage_usage" RENAME COLUMN "used_bytes" TO "uploads_used_bytes";--> statement-breakpoint
ALTER TABLE "storage_usage" ADD COLUMN "results_used_bytes" real DEFAULT 0;--> statement-breakpoint
ALTER TABLE "storage_usage" ADD COLUMN "general_used_bytes" real DEFAULT 0;