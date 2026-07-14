export function sessionEndedEmailTemplate(
  name: string,
  reason: "balance" | "session_cap" | "manual" | "crash_reconciled",
): string {
  const reasonText =
    reason === "balance"
      ? "Your credit balance was fully consumed by this session."
      : "Your session reached the maximum 4-hour limit.";
  return `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
  <h2 style="color: #6d28d9;">GPUCloud - Session Ended</h2>
  <p>Hi ${name},</p>
  <p>Your GPU session has been automatically stopped. ${reasonText}</p>
  <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0;">
    <p style="margin: 0; color: #b91c1c; font-weight: bold;">⚠️ All session data has been permanently wiped.</p>
    <p style="margin: 10px 0 0 0; color: #991b1b;">
      The RAM-disk was cleared when the container stopped. Any files or notebooks not downloaded before shutdown are gone.
    </p>
  </div>
  ${reason === "balance" ? '<p>Please top up your credits to start a new session: <a href="https://gpucloud.dev/billing">gpucloud.dev/billing</a></p>' : ""}
  <p>You can start a new session from: <a href="https://gpucloud.dev/instances">gpucloud.dev/instances</a></p>
  <p>Thanks,<br>The GPUCloud Team</p>
</div>`;
}
