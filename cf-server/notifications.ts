import type { ConsultationEnquiry, NotificationDeliveryStatus, OrderRecord } from '../src/types.ts';
import { buildTrayaConsultationEmailHtml, buildTrayaOrderEmailHtml } from '../server/emailTemplates.ts';
import { cleanEnv } from './crypto.ts';
import {
  getSettingsRawD1,
  loadPendingPreorderSubscribersD1,
  markPreorderSubscriberNotifiedD1,
  saveSettingsD1,
} from './d1.ts';
import type { Env } from './types.ts';

function normalizeWhatsAppPhone(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    return digits ? `+${digits}` : '';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return `+${digits}`;
}

async function sendGo4WhatsUpTemplate(params: {
  apiKey: string;
  secretKey: string;
  templateId: string;
  mobileNo: string;
  variablesBody: Array<{ variableKey: string; variableValue: string }>;
}): Promise<{ status: 'sent' | 'failed'; error?: string }> {
  const { apiKey, secretKey, templateId, mobileNo, variablesBody } = params;
  if (!apiKey || !secretKey || !templateId || !mobileNo) {
    return { status: 'failed', error: 'Missing Go4WhatsUp configuration or phone number' };
  }
  const url = `https://api.go4whatsup.com/developerApi/sendTemplateWithVariable/v1/${encodeURIComponent(apiKey)}/${encodeURIComponent(secretKey)}`;
  let lastError = 'Unknown Go4WhatsUp error';
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          mobileNo,
          variablesHeader: [],
          variablesBody,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!resp.ok) {
        const errBody = await resp.text().catch(() => '');
        lastError = `HTTP ${resp.status}: ${errBody.slice(0, 200)}`;
        console.error(`Go4WhatsUp attempt ${attempt} ${lastError}`);
        if (resp.status >= 500 && attempt < 2) continue;
        return { status: 'failed', error: lastError };
      }
      const data = (await resp.json().catch(() => null)) as { Succeeded?: boolean; ErrorMessage?: string } | null;
      if (data && data.Succeeded === false) {
        lastError = data.ErrorMessage || 'Template rejected by Go4WhatsUp';
        console.error(`Go4WhatsUp rejected template ${templateId}: ${lastError}`);
        return { status: 'failed', error: lastError };
      }
      return { status: 'sent' };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error(`Go4WhatsUp attempt ${attempt} failed:`, lastError);
    }
  }
  return { status: 'failed', error: lastError };
}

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
        signal: AbortSignal.timeout(10000),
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
        signal: AbortSignal.timeout(10000),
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

export async function sendPasswordResetOtpEmailCf(
  env: Env,
  email: string,
  otp: string,
): Promise<{ ok: boolean; status: 'sent' | 'failed' | 'not_configured' }> {
  const subject = 'Atmiya Ayurveda — Password Reset OTP';
  const text = [
    'Namaste,',
    '',
    'We received a request to reset the password for your Atmiya Ayurveda account.',
    `Your 6-digit verification OTP is: ${otp}`,
    '',
    'This OTP is valid for 15 minutes. Do not share this code with anyone.',
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#1A1124;color:#F7F3EA;border-radius:16px;">
      <h2 style="margin:0 0 12px;color:#E7D3A1;font-weight:600;">Atmiya Ayurveda — Password Reset</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#E2DFEB;">
        Use the 6-digit verification OTP below to reset your account password. This code is valid for <strong>15 minutes</strong>.
      </p>
      <div style="padding:16px;text-align:center;background:#2A1C3A;border:1px solid #D4AF37;border-radius:12px;margin:0 0 16px;">
        <span style="font-size:28px;letter-spacing:8px;font-weight:700;color:#FFE69A;">${otp}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#D6D1E0;">
        Do not share this code with anyone. If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  `;

  const res = await sendEmailViaResendOrWebhook(env, email, subject, text, html);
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

  const waApiKey = cleanEnv(env.WHATSAPP_API_KEY);
  const waSecretKey = cleanEnv(env.WHATSAPP_SECRET_KEY);
  const waOrderTemplate = cleanEnv(env.WHATSAPP_ORDER_TEMPLATE);
  const customerPhone = normalizeWhatsAppPhone(order.customer.phone);

  const productsSummary =
    order.items
      .map((i, idx) => `${idx + 1}. ${i.name} x${i.quantity}`)
      .join(' • ')
      .slice(0, 500) || 'Ayurvedic Formulation';
  const paymentSummary =
    order.paymentMethod === 'cod'
      ? 'Cash on Delivery'
      : order.paymentStatus === 'paid'
      ? 'Paid Online'
      : 'Online Payment';

  const origin = cleanEnv(env.PUBLIC_URL) || cleanEnv(env.APP_URL) || 'https://atmiyaayurveda.com';
  const bizHtml = buildTrayaOrderEmailHtml(order, { isBusinessCopy: true, origin });
  const custHtml = buildTrayaOrderEmailHtml(order, { origin });

  const [bizStatus, custStatus, waStatus] = await Promise.all([
    sendEmailViaResendOrWebhook(env, businessEmail, `New Order ${order.reference} — Atmiya Ayurveda`, businessText, bizHtml),
    sendEmailViaResendOrWebhook(
      env,
      order.customer.email,
      `Order Confirmation ${order.reference} — Atmiya Ayurveda`,
      customerText,
      custHtml,
    ),
    waApiKey && waSecretKey && waOrderTemplate && customerPhone
      ? sendGo4WhatsUpTemplate({
          apiKey: waApiKey,
          secretKey: waSecretKey,
          templateId: waOrderTemplate,
          mobileNo: customerPhone,
          variablesBody: [
            { variableKey: 'name', variableValue: order.customer.fullName || 'Customer' },
            { variableKey: 'order', variableValue: order.reference },
            { variableKey: 'products', variableValue: productsSummary },
            { variableKey: 'total', variableValue: order.totalAmount.toLocaleString('en-IN') },
            { variableKey: 'payment', variableValue: paymentSummary },
            { variableKey: 'status', variableValue: order.status || 'Confirmed' },
          ],
        })
      : Promise.resolve<{ status: 'not_configured'; error?: string }>({
          status: 'not_configured',
          error: !customerPhone ? 'Invalid phone number' : 'WhatsApp credentials not configured',
        }),
  ]);

  return {
    businessEmail: bizStatus.status === 'sent' ? 'sent' : 'not_configured',
    customerEmail: custStatus.status === 'sent' ? 'sent' : 'not_configured',
    whatsapp: waStatus.status === 'sent' ? 'sent' : 'not_configured',
    ...(waStatus.status !== 'sent' && waStatus.error ? { whatsappError: waStatus.error } : {}),
  };
}

export async function dispatchOrderStatusUpdateCf(
  env: Env,
  order: OrderRecord,
  channels = { email: true, whatsapp: true },
): Promise<{ customerEmail: 'sent' | 'not_configured'; whatsapp: 'sent' | 'not_configured' }> {
  const origin = cleanEnv(env.PUBLIC_URL) || cleanEnv(env.APP_URL) || 'https://atmiyaayurveda.com';
  const custHtml = buildTrayaOrderEmailHtml(order, { origin });
  const summaryLines = order.items
    .map((i) => `- ${i.name} (${i.packSize}) x${i.quantity} = ₹${i.lineTotal}`)
    .join('\n');
  const awbLine = order.shiprocket?.awbCode
    ? `Courier: ${order.shiprocket.courierName || 'Courier'} | AWB: ${order.shiprocket.awbCode}`
    : '';
  const customerText = [
    `Namaste ${order.customer.fullName},`,
    '',
    `Your Atmiya Ayurveda order ${order.reference} status is now: ${order.status}.`,
    awbLine,
    `Track your order: ${origin}/account`,
    '',
    'Items:',
    summaryLines,
  ]
    .filter(Boolean)
    .join('\n');

  const waApiKey = cleanEnv(env.WHATSAPP_API_KEY);
  const waSecretKey = cleanEnv(env.WHATSAPP_SECRET_KEY);
  const waOrderTemplate = cleanEnv(env.WHATSAPP_ORDER_TEMPLATE);
  const customerPhone = normalizeWhatsAppPhone(order.customer.phone);
  const productsSummary =
    order.items
      .map((i, idx) => `${idx + 1}. ${i.name} x${i.quantity}`)
      .join(' • ')
      .slice(0, 500) || 'Ayurvedic Formulation';
  const paymentAndStatus = `${order.status} (${order.paymentMethod === 'cod' ? 'COD' : 'Prepaid'})`;

  const [custStatus, waStatus] = await Promise.all([
    channels.email && order.customer.email
      ? sendEmailViaResendOrWebhook(
          env,
          order.customer.email,
          `Order ${order.reference} — ${order.status} | Atmiya Ayurveda`,
          customerText,
          custHtml,
        )
      : Promise.resolve({ status: 'not_configured' as const }),
    channels.whatsapp && waApiKey && waSecretKey && waOrderTemplate && customerPhone
      ? sendGo4WhatsUpTemplate({
          apiKey: waApiKey,
          secretKey: waSecretKey,
          templateId: waOrderTemplate,
          mobileNo: customerPhone,
          variablesBody: [
            { variableKey: 'name', variableValue: order.customer.fullName || 'Customer' },
            { variableKey: 'order', variableValue: order.reference },
            { variableKey: 'products', variableValue: productsSummary },
            { variableKey: 'total', variableValue: order.totalAmount.toLocaleString('en-IN') },
            { variableKey: 'payment', variableValue: paymentAndStatus },
            { variableKey: 'status', variableValue: order.status || 'Updated' },
          ],
        })
      : Promise.resolve<{ status: 'not_configured'; error?: string }>({ status: 'not_configured' }),
  ]);

  return {
    customerEmail: custStatus.status === 'sent' ? 'sent' : 'not_configured',
    whatsapp: waStatus.status === 'sent' ? 'sent' : 'not_configured',
  };
}

export async function dispatchConsultationNotificationCf(
  env: Env,
  enq: ConsultationEnquiry,
): Promise<void> {
  const businessEmail = cleanEnv(env.ORDER_NOTIFICATION_EMAIL) || 'atmiyaayurveda@gmail.com';
  const isGeneralEnquiry = !enq.preferredDate;
  const subject = isGeneralEnquiry
    ? `General Enquiry ${enq.reference} — ${enq.fullName}`
    : `Consultation ${enq.reference} — ${enq.fullName}`;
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

  const waApiKey = cleanEnv(env.WHATSAPP_API_KEY);
  const waSecretKey = cleanEnv(env.WHATSAPP_SECRET_KEY);
  const waConsultTemplate = cleanEnv(env.WHATSAPP_CONSULT_TEMPLATE);
  const patientPhone = normalizeWhatsAppPhone(enq.phone);
  const dateAndSlot = [enq.preferredDate, enq.timeSlot].filter(Boolean).join(' ') || 'To be confirmed';

  const origin = cleanEnv(env.PUBLIC_URL) || cleanEnv(env.APP_URL) || 'https://atmiyaayurveda.com';
  const bizConsultHtml = buildTrayaConsultationEmailHtml(enq, { isBusinessCopy: true, origin });
  const patientConsultHtml = buildTrayaConsultationEmailHtml(enq, { origin });

  await Promise.all([
    sendEmailViaResendOrWebhook(env, businessEmail, subject, text, bizConsultHtml),
    enq.email
      ? sendEmailViaResendOrWebhook(
          env,
          enq.email,
          `Consultation Request ${enq.reference} — Atmiya Ayurveda`,
          [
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
            .join('\n'),
          patientConsultHtml,
        )
      : Promise.resolve(),
    waApiKey && waSecretKey && waConsultTemplate && patientPhone
      ? sendGo4WhatsUpTemplate({
          apiKey: waApiKey,
          secretKey: waSecretKey,
          templateId: waConsultTemplate,
          mobileNo: patientPhone,
          variablesBody: [
            { variableKey: 'name', variableValue: enq.fullName || 'Patient' },
            { variableKey: 'reference', variableValue: enq.reference },
            { variableKey: 'Doctor', variableValue: enq.doctorName || 'Atmiya Ayurveda Team' },
            { variableKey: 'date&slot', variableValue: dateAndSlot },
            { variableKey: 'status', variableValue: enq.status || 'Pending Confirmation' },
          ],
        })
      : Promise.resolve(),
  ]);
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

export async function dispatchPreorderNotificationsCf(env: Env): Promise<void> {
  try {
    const db = env.DB;
    if (!db) return;
    const storeSettings = await getSettingsRawD1(db);
    if (!storeSettings || storeSettings.apothecaryMode !== 'preorder') return;
    const targetDate = typeof storeSettings.apothecaryPreorderDate === 'string'
      ? storeSettings.apothecaryPreorderDate
      : '';
    const targetMs = targetDate ? Date.parse(targetDate) : NaN;
    if (Number.isNaN(targetMs) || Date.now() < targetMs) return;

    const pending = await loadPendingPreorderSubscribersD1(db);
    const nowIso = new Date().toISOString();
    for (const sub of pending) {
      const email = sub.email.trim();
      const name = sub.name && sub.name.trim() ? sub.name.trim() : 'Friend';
      const subject = 'The Store Is Now Live — Atmiya Ayurveda';
      const text = [
        `Namaste ${name},`,
        '',
        'The wait is over! Atmiya Ayurveda’s store & curated herbal formulations are now live.',
        '',
        'Explore the store now: https://atmiyaayurveda.com/shop',
        '',
        'Warm regards,',
        'Atmiya Ayurveda',
      ].join('\n');
      const html = `
        <div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #140A1E; color: #FFFFFF; padding: 32px; border-radius: 20px; border: 1px solid #D4AF37;">
          <p style="color: #D4AF37; font-size: 12px; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 12px;">Atmiya Ayurveda · The Apothecary</p>
          <h1 style="font-size: 26px; margin: 0 0 16px; color: #FFFFFF;">We Are Now Live</h1>
          <p style="font-size: 15px; line-height: 1.6; color: #E2DFEB;">Namaste ${name},</p>
          <p style="font-size: 15px; line-height: 1.6; color: #E2DFEB;">The wait is over! Our curated Ayurvedic herbal formulations are now live on the website.</p>
          <p style="margin: 24px 0;">
            <a href="https://atmiyaayurveda.com/shop" style="display: inline-block; background: #D4AF37; color: #1A0D20; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-size: 14px;">Shop Now →</a>
          </p>
          <p style="font-size: 12px; color: #B9A5CA; margin-top: 24px;">Warm regards,<br/>Atmiya Ayurveda · Mumbai</p>
        </div>
      `;
      const res = await sendEmailViaResendOrWebhook(env, email, subject, text, html);
      if (res.status === 'sent') {
        await markPreorderSubscriberNotifiedD1(db, sub.id, nowIso);
      }
    }

    await saveSettingsD1(db, {
      ...storeSettings,
      apothecaryMode: 'products',
      showProductsOnWebsite: true,
      updatedAt: nowIso,
    });
  } catch (err) {
    console.error('Pre-order notification cron failed:', err instanceof Error ? err.message : String(err));
  }
}
