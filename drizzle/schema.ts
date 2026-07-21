import {
  pgTable,
  text,
  boolean,
  timestamp,
  uuid,
  serial,
  integer,
  real,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm"; //->not raw sql but sql template tags

const tz = { withTimezone: true } as const; // shorthand - every timestamp uses this

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  password: text("password"),
  provider: text("provider").default("credentials"),
  isVerified: boolean("is_verified").default(false),
  verifyCode: text("verify_code"),
  verifyCodeExpiry: timestamp("verify_code_expiry", tz),
  createdAt: timestamp("created_at", tz).defaultNow(),
  usedComputeMinutes: integer("used_compute_minutes").default(0),
  creditsBalancePaise: integer("credits_balance_paise").default(0), // INR paise; 2500p = ₹25 = 1hr GPU time
});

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
    email: text("email").notNull(),
    hostId: integer("host_id").references(() => hostNodes.id), // which physical host owns this container
    containerId: text("container_id"),
    gpuId: text("gpu_id"), // persists the in-memory GPU lock so reconciler can release it after a crash
    tunnelUrl: text("tunnel_url"),
    jupyterToken: text("jupyter_token"),
    status: text("status").default("booting"), // booting, running, stopped, failed
    startedAt: timestamp("started_at", tz).defaultNow(),
    stoppedAt: timestamp("stopped_at", tz),
    warningSent: boolean("warning_sent").default(false),
    sessionEndedNotifiedAt: timestamp("session_ended_notified_at", tz),
  },
  (table) => [
    uniqueIndex("one_active_container_per_user")
      .on(table.email)
      .where(sql`${table.status} IN ('booting', 'running')`),
  ],
);

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  jobName: text("job_name"),
  fileSize: real("file_size"),
  jobType: text("job_type"),
  inputUrl: text("input_url"),
  outputUrl: text("output_url"),
  status: text("status").default("queued"),
  progress: integer("progress").default(0),
  queueProgress: integer("queue_progress").default(0),
  validationProgress: integer("validation_progress").default(0),
  gpuProgress: integer("gpu_progress").default(0),
  renderProgress: integer("render_progress").default(0),
  packagingProgress: integer("packaging_progress").default(0),
  createdAt: timestamp("created_at", tz).defaultNow(),
  updatedAt: timestamp("updated_at", tz).defaultNow(),
  completedAt: timestamp("completed_at", tz),
  downloadedAt: timestamp("downloaded_at", tz),
});

export const storageUsage = pgTable("storage_usage", {
  email: text("email").primaryKey(),
  uploadsUsedBytes: real("uploads_used_bytes").default(0),
  resultsUsedBytes: real("results_used_bytes").default(0),
  generalUsedBytes: real("general_used_bytes").default(0),
});

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  email: text("email"),
  containerId: integer("container_id").references(() => containers.id), // FK so history queries don't rely on containerName string matching
  containerName: text("container_name"),
  gpu: text("gpu"),
  usageHours: real("usage_hours"),
  hourlyRate: real("hourly_rate"),
  billAmount: real("bill_amount"),
  status: text("status").default("unpaid"),
  createdAt: timestamp("created_at", tz).defaultNow(),
  paidAt: timestamp("paid_at", tz),
});

export const containerHistory = pgTable("container_history", {
  id: serial("id").primaryKey(),
  email: text("email"),
  containerId: integer("container_id").references(() => containers.id), // FK so history is queryable without string matching
  containerName: text("container_name"),
  gpu: text("gpu"),
  totalHours: real("total_hours"),
  totalBill: real("total_bill"),
  deletedAt: timestamp("deleted_at", tz).defaultNow(),
});

export const walletTransactions = pgTable(
  "wallet_transactions",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    type: text("type").notNull(), // 'pending' | 'topup' | 'debit' | 'refund' | 'failed'
    amountPaise: integer("amount_paise").notNull(), // INR paise; positive for topup/refund, negative for debit
    relatedInvoiceId: integer("related_invoice_id").references(
      () => invoices.id,
    ),
    razorpayOrderId: text("razorpay_order_id"), // NEW - set at order creation, before payment completes
    razorpayPaymentId: text("razorpay_payment_id"), // NEW - set from the webhook; the idempotency key for retried deliveries
    createdAt: timestamp("created_at", tz).defaultNow(),
  },
  (table) => [
    uniqueIndex("unique_razorpay_payment_id")
      .on(table.razorpayPaymentId)
      .where(sql`${table.razorpayPaymentId} IS NOT NULL`), // debit/refund rows have no payment id - partial index skips them
  ],
);
