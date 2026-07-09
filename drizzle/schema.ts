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

const tz = { withTimezone: true } as const; // shorthand — every timestamp uses this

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
});

export const hostNodes = pgTable("host_nodes", {
  id: serial("id").primaryKey(),
  tunnelUrl: text("tunnel_url").notNull(),
  gpuName: text("gpu_name"),
  vramMb: integer("vram_mb"),
  cores: integer("cores"),
  status: text("status").default("online"),
  lastSeen: timestamp("last_seen", tz).defaultNow(),
});

export const containers = pgTable(
  "containers",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    containerId: text("container_id"),
    tunnelUrl: text("tunnel_url"),
    jupyterToken: text("jupyter_token"),
    status: text("status").default("booting"), // booting, running, stopped, failed
    startedAt: timestamp("started_at", tz).defaultNow(),
    stoppedAt: timestamp("stopped_at", tz),
    warningSent: boolean("warning_sent").default(false), // For the Reaper 2-hr warning
  },
  (table) => [
    uniqueIndex("one_active_container_per_user")
      .on(table.email)
      .where(sql`${table.status} IN ('booting', 'running')`), // -> this sql is not raw sql as orm will convert and add protections(from sql injections) it into appropriate sql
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
  containerName: text("container_name"),
  gpu: text("gpu"),
  totalHours: real("total_hours"),
  totalBill: real("total_bill"),
  deletedAt: timestamp("deleted_at", tz).defaultNow(),
});
