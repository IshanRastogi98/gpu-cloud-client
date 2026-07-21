import { z } from "zod";

// Common sub-shapes

const PaymentEntity = z.object({
  id: z.string(), // pay_... payment ID
  order_id: z.string(), // order_... order ID
  amount: z.number().int(), // in paise
  currency: z.string(),
  status: z.string(), // 'captured' | 'failed' | etc.
});

// Supported event payloads

export const PaymentCapturedPayload = z.object({
  event: z.literal("payment.captured"),
  payload: z.object({
    payment: z.object({
      entity: PaymentEntity,
    }),
  }),
});

export const PaymentFailedPayload = z.object({
  event: z.literal("payment.failed"),
  payload: z.object({
    payment: z.object({
      entity: PaymentEntity,
    }),
  }),
});

// Union of all handled events - everything else is unhandled (acknowledged silently)
export const KnownWebhookEvent = z.discriminatedUnion("event", [
  PaymentCapturedPayload,
  PaymentFailedPayload,
]);

export type KnownWebhookEvent = z.infer<typeof KnownWebhookEvent>;
export type PaymentEntity = z.infer<typeof PaymentEntity>;
