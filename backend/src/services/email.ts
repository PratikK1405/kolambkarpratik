import { env } from '../config/env';
import { logger } from '../lib/logger';
import { escapeHtml, sanitizeHeaderValue } from '../lib/sanitize';

interface MailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

const resendConfigured = () =>
  env.RESEND_API_KEY.startsWith('re_') &&
  env.RESEND_API_KEY.length > 20 &&
  !env.RESEND_API_KEY.includes('123456');

async function sendMail(input: MailInput): Promise<{ sent: boolean; simulated: boolean }> {
  const to = sanitizeHeaderValue(input.to);
  const subject = sanitizeHeaderValue(input.subject);
  const from = env.CONTACT_FROM_EMAIL || 'Pratik Portfolio <onboarding@resend.dev>';

  if (!resendConfigured()) {
    logger.info({ to: to.replace(/(.).+(@.*)/, '$1***$2'), subject }, '[email] Resend not configured; simulated send');
    return { sent: false, simulated: true };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: input.text,
        html: input.html,
        ...(input.replyTo ? { reply_to: sanitizeHeaderValue(input.replyTo) } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      logger.warn({ status: response.status }, '[email] Resend rejected the request');
      return { sent: false, simulated: false };
    }
    return { sent: true, simulated: false };
  } catch (error) {
    logger.warn({ err: (error as Error).message }, '[email] Resend request failed');
    return { sent: false, simulated: false };
  }
}

export async function sendContactNotification(input: {
  name: string;
  email: string;
  message: string;
}): Promise<{ sent: boolean; simulated: boolean }> {
  if (!env.CONTACT_NOTIFICATION_EMAIL) return { sent: false, simulated: true };
  const name = escapeHtml(input.name);
  const message = escapeHtml(input.message).replace(/\n/g, '<br />');
  return sendMail({
    to: env.CONTACT_NOTIFICATION_EMAIL,
    replyTo: input.email,
    subject: `New portfolio message from ${sanitizeHeaderValue(input.name)}`,
    text: `From: ${input.name} <${input.email}>\n\n${input.message}`,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#1d1e1f">
      <h2 style="margin:0 0 12px">New portfolio message</h2>
      <p style="margin:0 0 4px"><strong>${name}</strong> &lt;${escapeHtml(input.email)}&gt;</p>
      <p style="white-space:pre-wrap">${message}</p>
    </div>`,
  });
}

export async function sendContactReply(input: {
  to: string;
  subject: string;
  message: string;
}): Promise<{ sent: boolean; simulated: boolean }> {
  const message = escapeHtml(input.message).replace(/\n/g, '<br />');
  return sendMail({
    to: input.to,
    subject: sanitizeHeaderValue(input.subject),
    text: input.message,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6;color:#1d1e1f">
      <p>${message}</p>
      <p style="color:#5a6272;font-size:13px">— Pratik Kolambkar</p>
    </div>`,
  });
}

export async function sendSecurityNotification(input: {
  event: string;
  detail: string;
}): Promise<void> {
  if (!env.CONTACT_NOTIFICATION_EMAIL) return;
  await sendMail({
    to: env.CONTACT_NOTIFICATION_EMAIL,
    subject: `Security notice: ${sanitizeHeaderValue(input.event)}`,
    text: input.detail,
    html: `<div style="font-family:system-ui,sans-serif;line-height:1.6">
      <h2>Security notice</h2>
      <p><strong>${escapeHtml(input.event)}</strong></p>
      <p>${escapeHtml(input.detail)}</p>
    </div>`,
  });
}
