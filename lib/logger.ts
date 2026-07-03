import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  // pretty-print in dev for readability, raw JSON in prod for log drains
  transport: isDev
    ? { target: "pino-pretty", options: { colorize: true } }
    : undefined,
});
