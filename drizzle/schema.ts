import {
  pgTable,
  text,
  boolean,
  timestamp,
  uuid,
  serial,
  integer,
  real,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique().notNull(),
  password: text("password"),
  provider: text("provider").default("credentials"),
  isVerified: boolean("is_verified").default(false),
  verifyCode: text("verify_code"),
  verifyCodeExpiry: timestamp("verify_code_expiry"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const hostNodes = pgTable("host_nodes", {
  id: serial("id").primaryKey(),
  tunnelUrl: text("tunnel_url").notNull(),
  gpuName: text("gpu_name"),
  vramMb: integer("vram_mb"),
  cores: integer("cores"),
  status: text("status").default("online"),
  lastSeen: timestamp("last_seen").defaultNow(),
});

export const containers = pgTable("containers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  containerName: text("container_name").unique().notNull(),
  gpu: text("gpu"),
  status: text("status").default("running"),
  createdAt: timestamp("created_at").defaultNow(),
  totalHours: real("total_hours").default(0),
  lastStarted: timestamp("last_started"),
  hourlyRate: real("hourly_rate"),
  totalBill: real("total_bill").default(0),
  billPaid: integer("bill_paid").default(0),
  jupyterPort: integer("jupyter_port"),
});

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
  createdAt: timestamp("created_at").defaultNow(),
  completedAt: timestamp("completed_at"),
  downloadedAt: timestamp("downloaded_at"),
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
  createdAt: timestamp("created_at").defaultNow(),
  paidAt: timestamp("paid_at"),
});

export const containerHistory = pgTable("container_history", {
  id: serial("id").primaryKey(),
  email: text("email"),
  containerName: text("container_name"),
  gpu: text("gpu"),
  totalHours: real("total_hours"),
  totalBill: real("total_bill"),
  deletedAt: timestamp("deleted_at").defaultNow(),
});
