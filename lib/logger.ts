import pino from "pino";
import axios from "axios";

const isDev = process.env.NODE_ENV !== "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  redact: {
    paths: [
      "req.headers.authorization",
      "headers.authorization",
      "config.headers.Authorization",
      "config.headers.authorization",
      "err.config.headers.Authorization",
      "err.config.headers.authorization",
      "err.response.config.headers.Authorization",
      "err.response.config.headers.authorization",
      "*.password",
      "*.token",
      "*.Authorization",
      "*.authorization",
    ],
    censor: "[REDACTED]",
  },
  transport: isDev
    ? { target: "pino-pretty", options: { colorize: true } }
    : undefined,
});

export interface SerializedError {
  message: string;
  name?: string;
  code?: string;
  status?: number;
  url?: string;
  method?: string;
  stack?: string;
}

export function serializeApiError(err: unknown): SerializedError {
  if (axios.isAxiosError(err)) {
    return {
      message: err.message,
      name: err.name,
      code: err.code,
      status: err.response?.status,
      url: err.config?.url?.split("?")[0],
      method: err.config?.method,
    };
  }
  if (err instanceof Error) {
    return {
      message: err.message,
      name: err.name,
      stack: err.stack
        ? err.stack.split("\n").slice(0, 3).join("\n")
        : undefined,
    };
  }
  return { message: String(err) };
}

export function formatApiError(
  req: Request | Record<string, unknown> | undefined,
  err: unknown,
) {
  const serialized = serializeApiError(err);

  const path =
    req && typeof req === "object" && "url" in req && typeof req.url === "string"
      ? req.url.split("?")[0]
      : undefined;
  const method =
    req &&
    typeof req === "object" &&
    "method" in req &&
    typeof req.method === "string"
      ? req.method
      : undefined;

  return {
    path,
    method,
    error_kind: serialized.name ?? "Error",
    error_message: serialized.message,
    error_code: serialized.code,
    error_status: serialized.status,
    error_url: serialized.url,
    error_method: serialized.method,
    error_stack: serialized.stack ?? null,
  };
}
