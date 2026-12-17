import { db } from "@/lib/db";
import { sql } from "drizzle-orm";
import { logger } from "@/lib/logger";
import { sendSessionEndedEmail } from "@/lib/mailer";

export const HOURLY_RATE_PAISE = 2500;
export const SESSION_CAP_MINUTES = 240;

export interface CloseoutResult {
  success: boolean;
  alreadyClosed?: boolean;
  billedAmountPaise?: number;
  elapsedMinutes?: number;
  error?: string;
}

export interface CloseoutOptions {
  /** Override end-time ceiling (e.g. emergency closeout capping at stop_requested_at). */
  billUpTo?: Date;
}

/**
 * Authoritative single-point container closeout and billing execution.
 * Uses a single-roundtrip atomic PostgreSQL CTE compatible with Neon HTTP.
 */
export async function closeOutContainerInDb(
  containerRowId: number,
  reportedReason: string,
  expectedHostId: number = 1,
  options?: CloseoutOptions,
): Promise<CloseoutResult> {
  const now = new Date();
  const nowIso = now.toISOString();
  const billEndIso = (
    options?.billUpTo && options.billUpTo.getTime() < now.getTime()
      ? options.billUpTo
      : now
  ).toISOString();

  let emailReason: "balance" | "session_cap" | "manual" | "crash_reconciled";
  if (reportedReason === "BALANCE_EXHAUSTED") emailReason = "balance";
  else if (
    reportedReason === "TIMEOUT" ||
    reportedReason === "MAX_DURATION_EXCEEDED"
  ) {
    emailReason = "session_cap";
  } else if (reportedReason === "USER_STOPPED") {
    emailReason = "manual";
  } else {
    emailReason = "crash_reconciled";
  }

  const isCrashReport =
    reportedReason === "HOST_SHUTDOWN" ||
    reportedReason === "CONTAINER_DISAPPEARED";

  try {
    const result = await db.execute<{
      container_id: number;
      email: string;
      running_at: string | null;
      elapsed_minutes: number;
      bill_amount_paise: number;
      user_name: string | null;
    }>(sql`
      WITH gate AS (
        UPDATE containers
        SET status = 'stopped', stopped_at = ${nowIso}::timestamptz
        WHERE id = ${containerRowId}
          AND (host_id = ${expectedHostId} OR (host_id IS NULL AND status = 'booting'))
          AND status IN ('booting', 'running', 'stopping')
        RETURNING id, email, container_id, running_at, stop_requested_at
      ),
      host_health AS (
        SELECT
          COALESCE(
            (
              SELECT last_seen >= (${nowIso}::timestamptz - INTERVAL '90 seconds')
              FROM host_nodes
              WHERE id = ${expectedHostId}
            ),
            false
          ) AS is_healthy,
          COALESCE(
            NULLIF(TRIM((SELECT gpu_name FROM host_nodes WHERE id = ${expectedHostId})), ''),
            'Unknown Compute Node'
          ) AS gpu_name
      ),
      billing_calc AS (
        SELECT
          g.id AS container_id,
          g.email,
          g.container_id AS docker_id,
          hh.gpu_name,
          g.running_at,
          CASE
            WHEN g.running_at IS NULL THEN 0
            WHEN ${isCrashReport} AND NOT hh.is_healthy THEN 0
            ELSE LEAST(
              GREATEST(
                1,
                CEIL(
                  EXTRACT(
                    EPOCH FROM (
                      LEAST(${billEndIso}::timestamptz, COALESCE(g.stop_requested_at, ${billEndIso}::timestamptz))
                      - g.running_at
                    )
                  ) / 60
                )
              ),
              ${SESSION_CAP_MINUTES}
            )::integer
          END AS elapsed_minutes,
          CASE
            WHEN g.running_at IS NULL THEN 0
            WHEN ${isCrashReport} AND NOT hh.is_healthy THEN 0
            ELSE CEIL(
              (
                LEAST(
                  GREATEST(
                    1,
                    CEIL(
                      EXTRACT(
                        EPOCH FROM (
                          LEAST(${billEndIso}::timestamptz, COALESCE(g.stop_requested_at, ${billEndIso}::timestamptz))
                          - g.running_at
                        )
                      ) / 60
                    )
                  ),
                  ${SESSION_CAP_MINUTES}
                ) * ${HOURLY_RATE_PAISE}
              )::numeric / 60
            )::integer
          END AS bill_amount_paise
        FROM gate g
        CROSS JOIN host_health hh
      ),
      user_debit AS (
        UPDATE users u
        SET
          credits_balance_paise = GREATEST(0, COALESCE(u.credits_balance_paise, 0) - bc.bill_amount_paise),
          debt_paise = u.debt_paise + GREATEST(0, bc.bill_amount_paise - COALESCE(u.credits_balance_paise, 0)),
          used_compute_minutes = COALESCE(u.used_compute_minutes, 0) + bc.elapsed_minutes
        FROM billing_calc bc
        WHERE u.email = bc.email
        RETURNING u.email, u.name, u.debt_paise
      ),
      invoice_insert AS (
        INSERT INTO invoices (
          email,
          container_id,
          container_name,
          gpu,
          usage_hours,
          hourly_rate,
          bill_amount,
          amount_paise,
          status,
          paid_at
        )
        SELECT
          bc.email,
          bc.container_id,
          COALESCE(bc.docker_id, 'db-' || bc.container_id::text),
          bc.gpu_name,
          ROUND((bc.elapsed_minutes::numeric / 60), 2),
          (${HOURLY_RATE_PAISE}::numeric / 100),
          ROUND((bc.bill_amount_paise::numeric / 100), 2),
          bc.bill_amount_paise,
          CASE WHEN ud.debt_paise = 0 THEN 'paid' ELSE 'unpaid' END,
          CASE WHEN ud.debt_paise = 0 THEN ${nowIso}::timestamptz ELSE NULL END
        FROM billing_calc bc
        JOIN user_debit ud ON ud.email = bc.email
        RETURNING id
      ),
      history_insert AS (
        INSERT INTO container_history (
          email,
          container_id,
          container_name,
          gpu,
          duration_minutes,
          cost_paise,
          total_hours,
          total_bill,
          deleted_at
        )
        SELECT
          bc.email,
          bc.container_id,
          COALESCE(bc.docker_id, 'db-' || bc.container_id::text),
          bc.gpu_name,
          bc.elapsed_minutes,
          bc.bill_amount_paise,
          ROUND((bc.elapsed_minutes::numeric / 60), 2),
          ROUND((bc.bill_amount_paise::numeric / 100), 2),
          ${nowIso}::timestamptz
        FROM billing_calc bc
      ),
      wallet_tx_insert AS (
        INSERT INTO wallet_transactions (
          email,
          type,
          amount_paise,
          related_invoice_id
        )
        SELECT
          bc.email,
          'debit',
          -bc.bill_amount_paise,
          ii.id
        FROM billing_calc bc
        JOIN invoice_insert ii ON true
        WHERE bc.bill_amount_paise > 0
      )
      SELECT
        bc.container_id,
        bc.email,
        bc.running_at,
        bc.elapsed_minutes,
        bc.bill_amount_paise,
        ud.name AS user_name
      FROM billing_calc bc
      JOIN user_debit ud ON ud.email = bc.email;
    `);

    const row = result.rows[0];
    if (!row) {
      return { success: true, alreadyClosed: true };
    }

    // Await mailer dispatch inside serverless execution so it is not frozen mid-flight (F19)
    try {
      await sendSessionEndedEmail(
        row.email,
        row.user_name || "Developer",
        emailReason,
      );
    } catch (mailErr) {
      logger.error(
        { err: mailErr, containerRowId },
        "[closeout] Failed to dispatch session ended email",
      );
    }

    return {
      success: true,
      alreadyClosed: false,
      billedAmountPaise: Number(row.bill_amount_paise),
      elapsedMinutes: Number(row.elapsed_minutes),
    };
  } catch (err) {
    logger.error(
      { err, containerRowId },
      "[closeOutContainerInDb] Execution error",
    );
    return { success: false, error: String(err) };
  }
}

