import pino from "pino";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  // pretty-print in dev for readability, raw JSON in prod for log drains
  transport: isDev
    ? { target: "pino-pretty", options: { colorize: true } }
    : undefined,
});

export function formatApiError(req: Request | any | undefined, err: unknown) {
  const error = err instanceof Error ? err : new Error(String(err));

  const path =
    req && typeof req === "object" && "url" in req ? req.url : undefined;
  const method =
    req && typeof req === "object" && "method" in req ? req.method : undefined;

  return {
    path,
    method,
    error_kind: error.name,
    error_message: error.message,
    error_stack: error.stack
      ? error.stack.split("\n").slice(0, 3).join("\n")
      : null,
  };
}
