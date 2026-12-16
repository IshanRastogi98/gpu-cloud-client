import {
  pgTable,
  text,
  boolean,
  timestamp,
  uuid,
  serial,
  integer,
  bigint,
  real,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const tz = { withTimezone: true } as const;

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").unique().notNull(),
    password: text("password"),
    provider: text("provider").default("credentials"),
    isVerified: boolean("is_verified").default(false),
    verifyCode: text("verify_code"),
    verifyCodeExpiry: timestamp("verify_code_expiry", tz),
    verifyCodeAttempts: integer("verify_code_attempts").default(0).notNull(),
    sessionVersion: integer("session_version").default(1).notNull(),
    createdAt: timestamp("created_at", tz).defaultNow(),
    usedComputeMinutes: integer("used_compute_minutes").default(0),
    creditsBalancePaise: integer("credits_balance_paise").default(0),
    debtPaise: integer("debt_paise").default(0).notNull(),
  },
  (table) => [
    uniqueIndex("users_email_lower_idx").on(sql`lower(${table.email})`),
  ],
);

export const hostNodes = pgTable("host_nodes", {
  id: serial("id").primaryKey(),
  tunnelUrl: text("tunnel_url").notNull(),
  gpuName: text("gpu_name"),
  vramMb: integer("vram_mb"),
  status: text("status").default("online"),
  lastSeen: timestamp("last_seen", tz).defaultNow(),
});

export const containers = pgTable(
  "containers",
  {
    id: serial("id").primaryKey(),
    email: text("email")
      .notNull()
      .references(() => users.email, { onDelete: "cascade" }),
    hostId: integer("host_id").references(() => hostNodes.id),
    containerId: text("container_id"),
    gpuId: text("gpu_id"),
    tunnelUrl: text("tunnel_url"),
    jupyterToken: text("jupyter_token"),
    status: text("status").default("booting"), // booting, running, stopping, stopped, failed
    startedAt: timestamp("started_at", tz).defaultNow(),
    runningAt: timestamp("running_at", tz),
    stopRequestedAt: timestamp("stop_requested_at", tz),
    stoppedAt: timestamp("stopped_at", tz),
    warningSent: boolean("warning_sent").default(false),
    sessionEndedNotifiedAt: timestamp("session_ended_notified_at", tz),
  },
  (table) => [
    uniqueIndex("one_active_container_per_user")
      .on(table.email)
      .where(sql`${table.status} IN ('booting', 'running', 'stopping')`),
    index("containers_email_started_idx").on(table.email, table.startedAt),
  ],
);

export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    email: text("email")
      .notNull()
      .references(() => users.email, { onDelete: "cascade" }),
    jobName: text("job_name"),
    fileSize: bigint("file_size", { mode: "number" }),
    jobType: text("job_type"),
    inputUrl: text("input_url"),
    outputUrl: text("output_url"),
    status: text("status").default("queued"),
    attempts: integer("attempts").default(0).notNull(),
    progress: integer("progress").default(0),
    queueProgress: integer("queue_progress").default(0),
    validationProgress: integer("validation_progress").default(0),
    gpuProgress: integer("gpu_progress").default(0),
    renderProgress: integer("render_progress").default(0),
    packagingProgress: integer("packaging_progress").default(0),
    createdAt: timestamp("created_at", tz).defaultNow(),
    startedAt: timestamp("started_at", tz),
    updatedAt: timestamp("updated_at", tz).defaultNow(),
    completedAt: timestamp("completed_at", tz),
    downloadedAt: timestamp("downloaded_at", tz),
    inputDeletedAt: timestamp("input_deleted_at", tz),
    params: jsonb("params"),
    leaseToken: text("lease_token"),
    leaseExpiresAt: timestamp("lease_expires_at", tz),
    leasedHostId: integer("leased_host_id").references(() => hostNodes.id),
    lastHeartbeatAt: timestamp("last_heartbeat_at", tz),
    computeStartedAt: timestamp("compute_started_at", tz),
    accumulatedComputeSeconds: integer("accumulated_compute_seconds")
      .default(0)
      .notNull(),
    computeMode: text("compute_mode"),
    effectiveRatePaise: integer("effective_rate_paise"),
    cancelledAt: timestamp("cancelled_at", tz),
    outputPresignExpiresAt: timestamp("output_presign_expires_at", tz),
    outputCleanupAfter: timestamp("output_cleanup_after", tz),
    resultSize: bigint("result_size", { mode: "number" }),
  },
  (table) => [
    uniqueIndex("unique_active_job_input_url")
      .on(table.inputUrl)
      .where(
        sql`${table.inputUrl} IS NOT NULL AND ${table.status} NOT IN ('cancelled', 'failed')`,
      ),
    index("jobs_email_created_idx").on(table.email, table.createdAt),
    index("jobs_status_created_idx").on(table.status, table.createdAt),
    index("jobs_output_cleanup_idx")
      .on(table.outputCleanupAfter)
      .where(sql`${table.outputCleanupAfter} IS NOT NULL`),
  ],
);

export const storageUsage = pgTable("storage_usage", {
  email: text("email")
    .primaryKey()
    .references(() => users.email, { onDelete: "cascade" }),
  uploadsUsedBytes: bigint("uploads_used_bytes", { mode: "number" }).default(0),
  resultsUsedBytes: bigint("results_used_bytes", { mode: "number" }).default(0),
  generalUsedBytes: bigint("general_used_bytes", { mode: "number" }).default(0),
});

export const uploadGrants = pgTable("upload_grants", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  email: text("email")
    .notNull()
    .references(() => users.email, { onDelete: "cascade" }),
  fileKey: text("file_key").notNull().unique(),
  claimedSizeBytes: bigint("claimed_size_bytes", { mode: "number" }).notNull(),
  verifiedSizeBytes: bigint("verified_size_bytes", { mode: "number" }),
  consumedAt: timestamp("consumed_at", tz),
  expiresAt: timestamp("expires_at", tz).notNull(),
  createdAt: timestamp("created_at", tz).defaultNow().notNull(),
});

export const usedJtis = pgTable(
  "used_jtis",
  {
    jti: text("jti").primaryKey(),
    expiresAt: timestamp("expires_at", tz).notNull(),
  },
  (table) => [index("used_jtis_expires_idx").on(table.expiresAt)],
);

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  email: text("email").references(() => users.email, { onDelete: "restrict" }),
  containerId: integer("container_id").references(() => containers.id),
  containerName: text("container_name"),
  gpu: text("gpu"),
  usageHours: real("usage_hours"),
  hourlyRate: real("hourly_rate"),
  billAmount: real("bill_amount"),
  amountPaise: integer("amount_paise").default(0).notNull(),
  status: text("status").default("unpaid"),
  createdAt: timestamp("created_at", tz).defaultNow(),
  paidAt: timestamp("paid_at", tz),
});

export const containerHistory = pgTable("container_history", {
  id: serial("id").primaryKey(),
  email: text("email").references(() => users.email, { onDelete: "restrict" }),
  containerId: integer("container_id").references(() => containers.id),
  containerName: text("container_name"),
  gpu: text("gpu"),
  durationMinutes: integer("duration_minutes").default(0).notNull(),
  costPaise: integer("cost_paise").default(0).notNull(),
  totalHours: real("total_hours"),
  totalBill: real("total_bill"),
  deletedAt: timestamp("deleted_at", tz).defaultNow(),
});

export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: serial("id").primaryKey(),
    email: text("email")
      .notNull()
      .references(() => users.email, { onDelete: "restrict" }),
    type: text("type").notNull(), // 'pending' | 'topup' | 'debit' | 'refund' | 'failed'
    amountPaise: integer("amount_paise").notNull(),
    relatedInvoiceId: integer("related_invoice_id").references(
      () => invoices.id,
    ),
    razorpayOrderId: text("razorpay_order_id"),
    razorpayPaymentId: text("razorpay_payment_id"),
    createdAt: timestamp("created_at", tz).defaultNow(),
  },
  (table) => [
    uniqueIndex("unique_razorpay_payment_id")
      .on(table.razorpayPaymentId)
      .where(sql`${table.razorpayPaymentId} IS NOT NULL`),
    index("wallet_tx_email_created_idx").on(table.email, table.createdAt),
    index("wallet_tx_order_id_idx")
      .on(table.razorpayOrderId)
      .where(sql`${table.razorpayOrderId} IS NOT NULL`),
  ],
);
