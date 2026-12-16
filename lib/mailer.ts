import nodemailer from "nodemailer";
import { verificationEmailTemplate } from "@/emails/verification.email";
import { warningEmailTemplate } from "@/emails/warning.email";
import { sessionEndedEmailTemplate } from "@/emails/sessionEnded.email";
import { logger } from "./logger";

// If SMTP_HOST is not set, fall back to jsonTransport which logs to console.
// This lets devs see the OTP code during local development without any SMTP setup.
const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : nodemailer.createTransport({ jsonTransport: true });

async function sendMailSafely(
  options: { to: string; subject: string; html: string },
  devMeta: Record<string, unknown>,
  devTag: string,
): Promise<void> {
  if (process.env.NODE_ENV === "production" && !process.env.SMTP_HOST) {
    logger.error({ to: options.to }, "[mailer] SMTP_HOST is missing in production");
    throw new Error("Email transport is not configured");
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? '"GPUCloud" <noreply@gpucloud.dev>',
    ...options,
  });

  if (!process.env.SMTP_HOST) {
    logger.info(devMeta, devTag);
  }
}

export async function sendVerificationEmail(
  email: string,
  name: string,
  code: string,
): Promise<void> {
  await sendMailSafely(
    {
      to: email,
      subject: "Verify your GPUCloud account",
      html: verificationEmailTemplate(name, code),
    },
    { email, code },
    "[mailer] Dev mode — OTP logged",
  );
}

export async function sendWarningEmail(
  email: string,
  name: string,
  containerName: string,
  remainingHours: number,
): Promise<void> {
  await sendMailSafely(
    {
      to: email,
      subject: "GPUCloud - Container Auto-Shutdown Warning",
      html: warningEmailTemplate(name, containerName, remainingHours),
    },
    { email },
    "[notify/session-warning] Dev mode — email logged",
  );
}

export async function sendSessionEndedEmail(
  email: string,
  name: string | null,
  reason: "balance" | "session_cap" | "manual" | "crash_reconciled",
): Promise<void> {
  await sendMailSafely(
    {
      to: email,
      subject: "GPUCloud - Your GPU Session Has Ended",
      html: sessionEndedEmailTemplate(name ?? "Developer", reason),
    },
    { email, reason },
    "[notify/session-ended] Dev mode — email logged",
  );
}
