import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

interface SendOtpOptions {
  to: string;
  code: string;
  expiresInMinutes?: number;
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    return transporter;
  }

  return null;
}

export async function sendOtpEmail({ to, code, expiresInMinutes = 10 }: SendOtpOptions): Promise<{ success: boolean; simulated?: boolean }> {
  const mailer = getTransporter();

  if (!mailer) {
    // In local dev without SMTP configured, cleanly log OTP to terminal for immediate testability
    console.log('\n======================================================');
    console.log(`🔐 [EMAIL OTP SERVICE - LOCAL / DEV SIMULATION]`);
    console.log(`📧 Recipient: ${to}`);
    console.log(`🔑 Verification Code: ${code}`);
    console.log(`⏱️  Expires in: ${expiresInMinutes} minutes`);
    console.log('======================================================\n');
    return { success: true, simulated: true };
  }

  const from = process.env.FROM_EMAIL || `Pratik Portfolio <no-reply@${process.env.DOMAIN || 'pratikkolambkar.dev'}>`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #0b0f17; color: #f3f4f6; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1);">
      <div style="font-size: 20px; font-weight: 700; color: #a3ff4d; margin-bottom: 16px; letter-spacing: -0.5px;">
        Pratik Kolambkar Portfolio
      </div>
      <h2 style="font-size: 22px; font-weight: 600; color: #ffffff; margin-top: 0; margin-bottom: 12px;">
        Admin Verification Code
      </h2>
      <p style="color: #9ca3af; font-size: 15px; line-height: 1.5; margin-bottom: 24px;">
        You requested to sign in to the Admin Dashboard. Enter the one-time verification passcode below to complete authentication:
      </p>
      <div style="background: rgba(163, 255, 77, 0.08); border: 1px solid rgba(163, 255, 77, 0.3); border-radius: 8px; padding: 20px; text-align: center; margin-bottom: 24px;">
        <span style="font-family: 'JetBrains Mono', monospace, Courier; font-size: 34px; font-weight: 700; letter-spacing: 8px; color: #a3ff4d;">
          ${code}
        </span>
      </div>
      <p style="color: #6b7280; font-size: 13px; margin-bottom: 0;">
        This code is valid for ${expiresInMinutes} minutes and can only be used once. If you did not request this login, please ignore this email.
      </p>
    </div>
  `;

  await mailer.sendMail({
    from,
    to,
    subject: `Your Admin Verification Code: ${code}`,
    text: `Your verification code is: ${code}. It expires in ${expiresInMinutes} minutes.`,
    html,
  });

  return { success: true, simulated: false };
}
