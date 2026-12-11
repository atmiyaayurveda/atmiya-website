import type { ConsultationEnquiry, NotificationDeliveryStatus, OrderRecord } from '../src/types.ts';
import { cleanEnv } from './crypto.ts';
import type { Env } from './types.ts';

async function sendEmailViaResendOrWebhook(
  env: Env,
  to: string,
  subject: string,
  text: string,
  html?: string,
): Promise<{ status: 'sent' | 'failed' | 'not_configured'; detail?: string }> {
  const resendKey = cleanEnv(env.RESEND_API_KEY);
  const webhookUrl = cleanEnv(env.EMAIL_NOTIFICATION_WEBHOOK_URL);
  const from = cleanEnv(env.SMTP_FROM) || 'Atmiya Ayurveda <onboarding@resend.dev>';
  let lastError = '';

  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}) }),
      });
      if (resp.ok) return { status: 'sent' };
      const errBody = await resp.text().catch(() => '');
      lastError = `Resend HTTP ${resp.status}: ${errBody.slice(0, 200)}`;
      console.error('Resend email failed:', lastError);
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Resend network error';
      console.error('Resend email exception:', lastError);
    }
  }

  if (webhookUrl) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, subject, text, html }),
      });
      if (resp.ok) return { status: 'sent' };
      const errBody = await resp.text().catch(() => '');
      lastError = `Webhook HTTP ${resp.status}: ${errBody.slice(0, 200)}`;
      console.error('Webhook email failed:', lastError);
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Webhook network error';
      console.error('Webhook email exception:', lastError);
    }
  }

  if (resendKey || webhookUrl) {
    return { status: 'failed', detail: lastError };
  }
  return { status: 'not_configured' };
}

export async function sendPasswordResetEmailCf(
  env: Env,
  email: string,
  resetToken: string,
  origin: string,
): Promise<{ ok: boolean; status: 'sent' | 'failed' | 'not_configured' }> {
  const resetUrl = `${origin.replace(/\/$/, '')}/account?reset=${encodeURIComponent(
    resetToken,
  )}&email=${encodeURIComponent(email)}`;
  const subject = 'Atmiya Ayurveda — Password Reset Request';
  const text = [
    'Namaste,',
    '',
    'We received a request to reset the password for your Atmiya Ayurveda account.',
    'Use the link below within 30 minutes to set a new password:',
    '',
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const res = await sendEmailViaResendOrWebhook(env, email, subject, text);
  return { ok: res.status === 'sent', status: res.status };
}

export async function dispatchOrderNotificationsCf(
  env: Env,
  order: OrderRecord,
): Promise<NotificationDeliveryStatus> {
  const businessEmail = cleanEnv(env.ORDER_NOTIFICATION_EMAIL) || 'atmiyaayurveda@gmail.com';
  const summaryLines = order.items
    .map((i) => `- ${i.name} (${i.packSize}) x${i.quantity} = ₹${i.lineTotal}`)
    .join('\n');

  const businessText = [
    `New Order: ${order.reference}`,
    `Customer: ${order.customer.fullName} (${order.customer.phone}, ${order.customer.email})`,
    `Payment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`,
    `Total: ₹${order.totalAmount}`,
    '',
    'Items:',
    summaryLines,
  ].join('\n');

  const customerText = [
    `Namaste ${order.customer.fullName},`,
    '',
    `Thank you for your order with Atmiya Ayurveda.`,
    `Order Reference: ${order.reference}`,
    `Status: ${order.status}`,
    `Total Amount: ₹${order.totalAmount}`,
    '',
    'Items:',
    summaryLines,
  ].join('\n');

  const [bizStatus, custStatus] = await Promise.all([
    sendEmailViaResendOrWebhook(env, businessEmail, `New Order ${order.reference} — Atmiya Ayurveda`, businessText),
    sendEmailViaResendOrWebhook(
      env,
      order.customer.email,
      `Order Confirmation ${order.reference} — Atmiya Ayurveda`,
      customerText,
    ),
  ]);

  return {
    businessEmail: bizStatus.status === 'sent' ? 'sent' : 'not_configured',
    customerEmail: custStatus.status === 'sent' ? 'sent' : 'not_configured',
    whatsapp: 'not_configured',
  };
}

export async function dispatchConsultationNotificationCf(
  env: Env,
  enq: ConsultationEnquiry,
): Promise<void> {
  const businessEmail = cleanEnv(env.ORDER_NOTIFICATION_EMAIL) || 'atmiyaayurveda@gmail.com';
  const subject = `Consultation ${enq.reference} — ${enq.fullName}`;
  const text = [
    `Reference: ${enq.reference}`,
    `Name: ${enq.fullName}`,
    `Phone: ${enq.phone}`,
    `Email: ${enq.email}`,
    `City: ${enq.city}`,
    `Type: ${enq.consultationType}`,
    enq.doctorName ? `Doctor: ${enq.doctorName}` : '',
    enq.preferredDate ? `Date: ${enq.preferredDate} ${enq.timeSlot || ''}` : '',
    `Status: ${enq.status}`,
    `Message: ${enq.message}`,
  ]
    .filter(Boolean)
    .join('\n');

  await sendEmailViaResendOrWebhook(env, businessEmail, subject, text);
  if (enq.email) {
    const patientText = [
      `Namaste ${enq.fullName},`,
      '',
      `We have received your consultation request (${enq.reference}).`,
      enq.doctorName ? `Doctor: ${enq.doctorName}` : '',
      enq.preferredDate ? `Date: ${enq.preferredDate} ${enq.timeSlot || ''}` : '',
      `Status: ${enq.status}`,
      '',
      'For any assistance, contact us on WhatsApp at +91 97693 65699 or contact@atmiyaayurveda.com.',
    ]
      .filter(Boolean)
      .join('\n');
    await sendEmailViaResendOrWebhook(
      env,
      enq.email,
      `Consultation Request ${enq.reference} — Atmiya Ayurveda`,
      patientText,
    );
  }
}

export async function sendTestEmailCf(
  env: Env,
): Promise<{ ok: boolean; message: string }> {
  const to = cleanEnv(env.ORDER_NOTIFICATION_EMAIL) || 'atmiyaayurveda@gmail.com';
  const res = await sendEmailViaResendOrWebhook(
    env,
    to,
    'Atmiya Ayurveda — Test Notification Email',
    'Your Atmiya Ayurveda Cloudflare email notification configuration is working.',
  );
  if (res.status === 'sent') {
    return { ok: true, message: `Test email sent to ${to}.` };
  }
  if (res.status === 'not_configured') {
    return {
      ok: false,
      message: 'Email provider not configured. Add RESEND_API_KEY or EMAIL_NOTIFICATION_WEBHOOK_URL in Cloudflare.',
    };
  }
  return {
    ok: false,
    message: `Failed to send test email (${res.detail || 'check RESEND_API_KEY / SMTP_FROM / webhook'}).`,
  };
}
