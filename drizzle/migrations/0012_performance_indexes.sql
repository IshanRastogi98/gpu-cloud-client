-- Performance indexes for hot dashboard, dequeue, webhook, and cron queries (Pre-Delivery P0)
CREATE INDEX IF NOT EXISTS "containers_email_started_idx" ON "containers" ("email", "started_at");
CREATE INDEX IF NOT EXISTS "jobs_email_created_idx" ON "jobs" ("email", "created_at");
CREATE INDEX IF NOT EXISTS "jobs_status_created_idx" ON "jobs" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "jobs_output_cleanup_idx" ON "jobs" ("output_cleanup_after") WHERE "output_cleanup_after" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "used_jtis_expires_idx" ON "used_jtis" ("expires_at");
CREATE INDEX IF NOT EXISTS "wallet_tx_email_created_idx" ON "wallet_transactions" ("email", "created_at");
CREATE INDEX IF NOT EXISTS "wallet_tx_order_id_idx" ON "wallet_transactions" ("razorpay_order_id") WHERE "razorpay_order_id" IS NOT NULL;
