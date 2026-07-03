export function verificationEmailTemplate(name: string, code: string): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify your GPUCloud account</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0a0a0f; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0a0a0f; padding: 60px 20px;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; background-color: #12121a; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; overflow: hidden;">
          
          <!-- Header -->
          <tr>
            <td align="center" style="padding: 40px 0 20px 0;">
              <div style="font-size: 24px; font-weight: bold; color: #ffffff;">
                <span style="color: #a78bfa;">⬡</span> GPUCloud
              </div>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 0 40px 40px 40px; text-align: center;">
              <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 600; color: #ffffff;">Verify your email address</h2>
              <p style="margin: 0 0 32px 0; font-size: 15px; line-height: 1.6; color: rgba(255,255,255,0.7);">
                Hi ${name},<br>
                Welcome to GPUCloud! To complete your registration and start launching containers, please enter the 6-digit verification code below:
              </p>

              <!-- Verification Code Box -->
              <table border="0" cellspacing="0" cellpadding="0" style="margin: 0 auto 32px auto;">
                <tr>
                  <td align="center" style="background-color: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 24px 32px;">
                    <div style="font-size: 32px; font-weight: 700; letter-spacing: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace; color: #ffffff; margin-right: -12px;">${code}</div>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 8px 0; font-size: 14px; color: rgba(255,255,255,0.5);">
                This code will expire in 15 minutes.
              </p>
              <p style="margin: 0; font-size: 14px; color: rgba(255,255,255,0.5);">
                If you didn't request this email, you can safely ignore it.
              </p>
            </td>
          </tr>
          
        </table>
        
        <!-- Footer -->
        <table width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 500px; margin-top: 24px;">
          <tr>
            <td align="center" style="font-size: 12px; color: rgba(255,255,255,0.3);">
              &copy; ${new Date().getFullYear()} GPUCloud. All rights reserved.<br>
              This is an automated message, please do not reply.
            </td>
          </tr>
        </table>
        
      </td>
    </tr>
  </table>
</body>
</html>
  `
}
