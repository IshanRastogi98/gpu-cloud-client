export const warningEmailTemplate = (name: string, containerName: string, remainingHours: number) => `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
  <h2 style="color: #6d28d9;">GPUCloud - Action Required</h2>
  <p>Hi ${name},</p>
  <p>Your interactive GPU container <strong>${containerName}</strong> has been running for an extended period.</p>
  <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0;">
    <p style="margin: 0; color: #b45309; font-weight: bold;">
      ⚠️ Ephemeral Storage Warning
    </p>
    <p style="margin: 10px 0 0 0; color: #92400e;">
      The instance will automatically shut down in approximately <strong>${remainingHours} hours</strong> to free up GPU resources.
      <strong>Please download any files or notebooks you wish to keep.</strong> Once the container stops, the RAM-disk is wiped and all data is permanently destroyed.
    </p>
  </div>
  <p>You can manage your container from the dashboard: <a href="https://gpucloud.dev/instances">gpucloud.dev/instances</a></p>
  <p>Thanks,<br>The GPUCloud Team</p>
</div>
`;
