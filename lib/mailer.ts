import nodemailer from "nodemailer";
import { verificationEmailTemplate } from "@/emails/verification.email";
import { warningEmailTemplate } from "@/emails/warning.email";
import { sessionEndedEmailTemplate } from "@/emails/sessionEnded.email";
import { logger } from "./logger";

// If SMTP_HOST is not set, fall back to jsonTransport which logs to console.
// This lets devs see the OTP code during local development without any SMTP setup.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const transporter = nodemailer.createTransport(
  (process.env.SMTP_HOST
    ? {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: false,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      }
    : { jsonTransport: true }) as any,
);

export async function sendVerificationEmail(
  email: string,
  name: string,
  code: string,
): Promise<void> {
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM ?? '"GPUCloud" <noreply@gpucloud.dev>',
    to: email,
    subject: "Verify your GPUCloud account",
    html: verificationEmailTemplate(name, code),
  });

  // Dev fallback: log the email JSON so you can read the OTP without SMTP
  if (!process.env.SMTP_HOST) {
    logger.info({ email, code }, "[mailer] Dev mode — OTP logged");
  }
}

export async function sendWarningEmail(
  email: string,
  name: string,
  containerName: string,
  remainingHours: number,
): Promise<void> {
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM ?? '"GPUCloud" <noreply@gpucloud.dev>',
    to: email,
    subject: "GPUCloud - Container Auto-Shutdown Warning",
    html: warningEmailTemplate(name, containerName, remainingHours),
  });

  if (!process.env.SMTP_HOST) {
    logger.info({ email }, "[notify/session-warning] Dev mode — email logged");
  }
}
export async function sendSessionEndedEmail(
  email: string,
  name: string | null,
  reason: "balance" | "session_cap" | "manual" | "crash_reconciled",
): Promise<void> {
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM ?? '"GPUCloud" <noreply@gpucloud.dev>',
    to: email,
    subject: "GPUCloud - Your GPU Session Has Ended",
    html: sessionEndedEmailTemplate(name ?? "Developer", reason),
  });

  if (!process.env.SMTP_HOST) {
    logger.info(
      { email, reason },
      "[notify/session-ended] Dev mode — email logged",
    );
  }
}
