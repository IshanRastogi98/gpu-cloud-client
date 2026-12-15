ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "leased_host_id" integer REFERENCES "host_nodes"("id");

-- Single-host backfill for any in-flight jobs before enabling host-scoped drain
UPDATE "jobs"
SET "leased_host_id" = 1
WHERE "leased_host_id" IS NULL
  AND "status" IN ('starting', 'processing')
  AND EXISTS (SELECT 1 FROM "host_nodes" WHERE "id" = 1);

