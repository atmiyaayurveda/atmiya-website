import nodemailer from 'nodemailer';
import type { ConsultationEnquiry, OrderRecord } from '../src/types.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getTargetBusinessEmail(): string {
  return (process.env.ORDER_NOTIFICATION_EMAIL || 'atmiyaayurveda@gmail.com').trim();
}

function getSmtpCredentials() {
  const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const smtpPort = Number(process.env.SMTP_PORT || (smtpHost.includes('gmail.com') ? 465 : 587));
  const rawPass = (
    process.env.SMTP_PASS ||
    process.env.smtp_pass ||
    process.env.SMTP_PASSWORD ||
    process.env.GMAIL_APP_PASSWORD ||
    ''
  ).trim();
  const smtpPass = smtpHost.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  const smtpUser = (
    process.env.SMTP_USER ||
    process.env.smtp_user ||
    (smtpPass ? getTargetBusinessEmail() : '')
  ).trim();
  const smtpFrom = (process.env.SMTP_FROM || smtpUser || 'no-reply@atmiyaayurveda.com').trim();
  return { smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom };
}

export function getEmailConfigStatus() {
  const { smtpUser, smtpPass } = getSmtpCredentials();
  const hasSmtp = Boolean(smtpUser && smtpPass);
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasWebhook = Boolean(process.env.EMAIL_NOTIFICATION_WEBHOOK_URL);
  return {
    configured: hasSmtp || hasResend || hasWebhook,
    provider: hasSmtp ? 'gmail_smtp' : hasResend ? 'resend' : hasWebhook ? 'webhook' : 'none',
    targetEmail: getTargetBusinessEmail(),
  };
}

async function sendEmailMessage(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom } = getSmtpCredentials();

  // 1. Direct Gmail / SMTP transport via nodemailer
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
      await transporter.sendMail({
        from: `"Atmiya Ayurveda" <${smtpFrom}>`,
        to: params.to,
        replyTo: params.replyTo,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SMTP delivery failed';
      return { ok: false, error: msg };
    }
  }

  // 2. Optional Resend HTTP API fallback
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.SMTP_FROM || 'Atmiya Ayurveda <onboarding@resend.dev>',
          to: [params.to],
          reply_to: params.replyTo,
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.ok) return { ok: true };
      return { ok: false, error: `Resend HTTP ${resp.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Resend failed' };
    }
  }

  // 3. Optional Email Relay Webhook
  const emailWebhook = process.env.EMAIL_NOTIFICATION_WEBHOOK_URL?.trim();
  if (emailWebhook) {
    try {
      const resp = await fetch(emailWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(10000),
      });
      if (resp.ok) return { ok: true };
      return { ok: false, error: `Webhook HTTP ${resp.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Webhook failed' };
    }
  }

  return { ok: false, error: 'Email credentials not configured' };
}

function buildOrderEmailContent(order: OrderRecord) {
  const addr = order.customer.shippingAddress;
  const addressLine = [
    addr.houseNo,
    addr.street,
    addr.landmark,
    `${addr.city}, ${addr.state} - ${addr.pinCode}`,
    addr.country,
  ]
    .filter(Boolean)
    .join(', ');

  const itemTextLines = order.items
    .map(
      (i, idx) =>
        `${idx + 1}. ${i.name} (${i.packSize}) x ${i.quantity} @ INR ${i.unitPrice} = INR ${i.lineTotal}`,
    )
    .join('\n');

  const text = [
    `NEW ORDER RECEIVED — ATMIYA AYURVEDA`,
    `Order Reference: ${order.reference}`,
    `Order Date: ${new Date(order.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
    `Order Status: ${order.status}`,
    `Payment Method: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`,
    order.cashfreePaymentId ? `Cashfree Payment ID: ${order.cashfreePaymentId}` : '',
    ``,
    `CUSTOMER DETAILS`,
    `Name: ${order.customer.fullName}`,
    `Mobile: ${order.customer.phone}`,
    `Email: ${order.customer.email}`,
    `Shipping Address: ${addressLine}`,
    order.customer.billingAddressDifferent && order.customer.billingAddress
      ? `Billing Address: ${order.customer.billingAddress}`
      : '',
    order.customer.orderNotes ? `Order Notes: ${order.customer.orderNotes}` : '',
    ``,
    `ORDER ITEMS`,
    itemTextLines,
    ``,
    `SUMMARY`,
    `Subtotal: INR ${order.subtotal}`,
    order.discountAmount > 0 ? `Discount (${order.couponCode || ''}): -INR ${order.discountAmount}` : '',
    `Shipping: INR ${order.shippingCharge}`,
    `Tax: INR ${order.taxAmount}`,
    `Total Payable: INR ${order.totalAmount}`,
  ]
    .filter(Boolean)
    .join('\n');

  const itemRowsHtml = order.items
    .map(
      (i) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #E5D2A0;">${escapeHtml(i.name)}<br><small style="color:#666;">${escapeHtml(i.packSize)}</small></td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5D2A0;text-align:center;">${i.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5D2A0;text-align:right;">₹${i.unitPrice.toLocaleString('en-IN')}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E5D2A0;text-align:right;font-weight:600;">₹${i.lineTotal.toLocaleString('en-IN')}</td>
      </tr>`,
    )
    .join('');

  const html = `
  <div style="font-family:Georgia,serif;background:#F7F3EA;padding:28px;color:#302733;">
    <div style="max-width:640px;margin:0 auto;background:#FFFCF7;border:1px solid #D4AF37;padding:28px;">
      <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF37;margin:0;">Atmiya Ayurveda · New Order</p>
      <h1 style="color:#392448;margin:6px 0 18px;font-size:26px;">Order ${escapeHtml(order.reference)}</h1>

      <table style="width:100%;font-family:sans-serif;font-size:13px;border-collapse:collapse;margin-bottom:20px;">
        <tr><td style="padding:4px 0;color:#666;">Status:</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(order.status)}</td></tr>
        <tr><td style="padding:4px 0;color:#666;">Payment:</td><td style="padding:4px 0;">${escapeHtml(order.paymentMethod.toUpperCase())} (${escapeHtml(order.paymentStatus)})</td></tr>
        ${order.cashfreePaymentId ? `<tr><td style="padding:4px 0;color:#666;">Cashfree ID:</td><td style="padding:4px 0;">${escapeHtml(order.cashfreePaymentId)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#666;">Customer:</td><td style="padding:4px 0;font-weight:600;">${escapeHtml(order.customer.fullName)}</td></tr>
        <tr><td style="padding:4px 0;color:#666;">Phone:</td><td style="padding:4px 0;">${escapeHtml(order.customer.phone)}</td></tr>
        <tr><td style="padding:4px 0;color:#666;">Email:</td><td style="padding:4px 0;">${escapeHtml(order.customer.email)}</td></tr>
        <tr><td style="padding:4px 0;color:#666;vertical-align:top;">Shipping Address:</td><td style="padding:4px 0;">${escapeHtml(addressLine)}</td></tr>
        ${order.customer.billingAddressDifferent && order.customer.billingAddress ? `<tr><td style="padding:4px 0;color:#666;">Billing Address:</td><td style="padding:4px 0;">${escapeHtml(order.customer.billingAddress)}</td></tr>` : ''}
        ${order.customer.orderNotes ? `<tr><td style="padding:4px 0;color:#666;">Notes:</td><td style="padding:4px 0;">${escapeHtml(order.customer.orderNotes)}</td></tr>` : ''}
      </table>

      <table style="width:100%;font-family:sans-serif;font-size:13px;border-collapse:collapse;border-top:2px solid #392448;">
        <thead>
          <tr style="background:#F7F3EA;color:#392448;">
            <th style="padding:10px 12px;text-align:left;">Formulation</th>
            <th style="padding:10px 12px;text-align:center;">Qty</th>
            <th style="padding:10px 12px;text-align:right;">Unit</th>
            <th style="padding:10px 12px;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${itemRowsHtml}</tbody>
      </table>

      <div style="font-family:sans-serif;font-size:13px;margin-top:16px;text-align:right;line-height:1.7;">
        <div>Subtotal: ₹${order.subtotal.toLocaleString('en-IN')}</div>
        ${order.discountAmount > 0 ? `<div>Discount (${escapeHtml(order.couponCode || '')}): −₹${order.discountAmount.toLocaleString('en-IN')}</div>` : ''}
        <div>Shipping: ₹${order.shippingCharge.toLocaleString('en-IN')}</div>
        <div>Tax: ₹${order.taxAmount.toLocaleString('en-IN')}</div>
        <div style="font-size:16px;font-weight:700;color:#392448;margin-top:6px;">Total Payable: ₹${order.totalAmount.toLocaleString('en-IN')}</div>
      </div>
    </div>
  </div>`;

  return { text, html };
}

function buildEnquiryEmailContent(enquiry: ConsultationEnquiry) {
  const modeDisplay =
    enquiry.consultationMode === 'video'
      ? enquiry.isFollowUp
        ? 'Online Video Consultation — Followup Appointment'
        : 'Online Video Consultation — First-Time Video Consultation'
      : enquiry.consultationMode === 'in-person'
      ? 'In-Person Consultation (Andheri West, Mumbai)'
      : enquiry.consultationType;

  const feeDisplay =
    typeof enquiry.feeAmount === 'number'
      ? `INR ${enquiry.feeAmount.toLocaleString('en-IN')}`
      : 'Not specified';

  const lockDisplay = enquiry.timeSlot
    ? `Reserved until ${enquiry.preferredDate} at ${enquiry.timeSlot} (reopens only if cancelled or rescheduled)`
    : 'N/A';

  const text = [
    `NEW CONSULTATION APPOINTMENT BOOKING — ATMIYA AYURVEDA`,
    `Reference: ${enquiry.reference}`,
    `Submitted: ${new Date(enquiry.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
    `Status: ${enquiry.status}`,
    enquiry.paymentStatus ? `Payment Status: ${enquiry.paymentStatus.toUpperCase()} (${feeDisplay})` : '',
    enquiry.cashfreePaymentId ? `Cashfree Payment ID: ${enquiry.cashfreePaymentId}` : '',
    ``,
    `APPOINTMENT SCHEDULE`,
    `Consultation Mode: ${modeDisplay}`,
    enquiry.doctorName ? `Selected Doctor: ${enquiry.doctorName}` : '',
    `Appointment Date: ${enquiry.preferredDate}`,
    enquiry.timeSlot ? `Time Slot: ${enquiry.timeSlot} (${lockDisplay})` : '',
    `Consultation Fee: ${feeDisplay}`,
    ``,
    `PATIENT CONTACT DETAILS`,
    `Full Name: ${enquiry.fullName}`,
    `Phone: ${enquiry.phone}`,
    `Email: ${enquiry.email}`,
    `City: ${enquiry.city}`,
    `Message: ${enquiry.message || '(None provided)'}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
  <div style="font-family:Georgia,serif;background:#F7F3EA;padding:28px;color:#302733;">
    <div style="max-width:600px;margin:0 auto;background:#FFFCF7;border:1px solid #D4AF37;padding:28px;">
      <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF37;margin:0;">Atmiya Ayurveda · Consultation Appointment</p>
      <h1 style="color:#392448;margin:6px 0 18px;font-size:24px;">${escapeHtml(enquiry.reference)}</h1>
      <table style="width:100%;font-family:sans-serif;font-size:13px;border-collapse:collapse;">
        <tr><td style="padding:6px 0;color:#666;">Patient Name:</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(enquiry.fullName)}</td></tr>
        <tr><td style="padding:6px 0;color:#666;">Phone:</td><td style="padding:6px 0;">${escapeHtml(enquiry.phone)}</td></tr>
        <tr><td style="padding:6px 0;color:#666;">Email:</td><td style="padding:6px 0;">${escapeHtml(enquiry.email)}</td></tr>
        <tr><td style="padding:6px 0;color:#666;">City:</td><td style="padding:6px 0;">${escapeHtml(enquiry.city)}</td></tr>
        <tr><td style="padding:6px 0;color:#666;">Consultation Mode:</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(modeDisplay)}</td></tr>
        ${enquiry.doctorName ? `<tr><td style="padding:6px 0;color:#666;">Doctor:</td><td style="padding:6px 0;font-weight:600;color:#392448;">${escapeHtml(enquiry.doctorName)}</td></tr>` : ''}
        <tr><td style="padding:6px 0;color:#666;">Appointment Date:</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(enquiry.preferredDate)}</td></tr>
        ${enquiry.timeSlot ? `<tr><td style="padding:6px 0;color:#666;">Time Slot:</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(enquiry.timeSlot)}</td></tr>` : ''}
        ${typeof enquiry.feeAmount === 'number' ? `<tr><td style="padding:6px 0;color:#666;">Consultation Fee:</td><td style="padding:6px 0;font-weight:700;color:#392448;">₹${enquiry.feeAmount.toLocaleString('en-IN')}</td></tr>` : ''}
        ${enquiry.paymentStatus ? `<tr><td style="padding:6px 0;color:#666;">Payment Status:</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(enquiry.paymentStatus.toUpperCase())} ${enquiry.cashfreePaymentId ? `(Cashfree ID: ${escapeHtml(enquiry.cashfreePaymentId)})` : ''}</td></tr>` : ''}
        ${enquiry.timeSlot ? `<tr><td style="padding:6px 0;color:#666;">Slot Hold:</td><td style="padding:6px 0;">${escapeHtml(lockDisplay)}</td></tr>` : ''}
        <tr><td style="padding:6px 0;color:#666;">Status:</td><td style="padding:6px 0;">${escapeHtml(enquiry.status)}</td></tr>
        <tr><td style="padding:6px 0;color:#666;vertical-align:top;">Message:</td><td style="padding:6px 0;">${escapeHtml(enquiry.message || '(None provided)')}</td></tr>
      </table>
    </div>
  </div>`;

  return { text, html };
}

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
}): Promise<'sent' | 'failed'> {
  const { apiKey, secretKey, templateId, mobileNo, variablesBody } = params;
  if (!apiKey || !secretKey || !templateId || !mobileNo) return 'failed';
  const url = `https://api.go4whatsup.com/developerApi/sendTemplateWithVariable/v1/${encodeURIComponent(apiKey)}/${encodeURIComponent(secretKey)}`;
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
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) {
      return 'failed';
    }
    const data = (await resp.json().catch(() => null)) as { Succeeded?: boolean } | null;
    if (data && data.Succeeded === false) {
      return 'failed';
    }
    return 'sent';
  } catch {
    return 'failed';
  }
}

export async function dispatchOrderNotifications(
  order: OrderRecord,
): Promise<OrderRecord['notificationStatus']> {
  const status: OrderRecord['notificationStatus'] = {
    businessEmail: 'not_configured',
    customerEmail: 'not_configured',
    whatsapp: 'not_configured',
  };

  const targetBusinessEmail = getTargetBusinessEmail();
  const { text, html } = buildOrderEmailContent(order);

  // 1. Send full order details to atmiyaayurveda@gmail.com
  const bizResult = await sendEmailMessage({
    to: targetBusinessEmail,
    replyTo: order.customer.email,
    subject: `New Atmiya Ayurveda Order ${order.reference} — ₹${order.totalAmount.toLocaleString('en-IN')}`,
    text,
    html,
  });
  if (bizResult.ok) {
    status.businessEmail = 'sent';
  }

  // 2. Send customer confirmation email
  if (order.customer.email) {
    const custResult = await sendEmailMessage({
      to: order.customer.email,
      replyTo: targetBusinessEmail,
      subject: `Atmiya Ayurveda Order Confirmation — ${order.reference}`,
      text: `Thank you for ordering from Atmiya Ayurveda.\n\n${text}`,
      html,
    });
    if (custResult.ok) {
      status.customerEmail = 'sent';
    }
  }

  // 3. Go4WhatsUp or optional WhatsApp Cloud API notification
  const go4ApiKey = (process.env.WHATSAPP_API_KEY || '').trim();
  const go4SecretKey = (process.env.WHATSAPP_SECRET_KEY || '').trim();
  const go4OrderTemplate = (process.env.WHATSAPP_ORDER_TEMPLATE || '').trim();
  const customerPhone = normalizeWhatsAppPhone(order.customer.phone);

  if (go4ApiKey && go4SecretKey && go4OrderTemplate && customerPhone) {
    const productsSummary =
      order.items
        .map((i) => `${i.name} x${i.quantity}`)
        .join(', ')
        .slice(0, 500) || 'Ayurvedic Formulation';
    const paymentSummary = `${order.paymentMethod.toUpperCase()} (${order.paymentStatus})`;
    const waRes = await sendGo4WhatsUpTemplate({
      apiKey: go4ApiKey,
      secretKey: go4SecretKey,
      templateId: go4OrderTemplate,
      mobileNo: customerPhone,
      variablesBody: [
        { variableKey: 'name', variableValue: order.customer.fullName || 'Customer' },
        { variableKey: 'order', variableValue: order.reference },
        { variableKey: 'products', variableValue: productsSummary },
        { variableKey: 'total', variableValue: `₹${order.totalAmount}` },
        { variableKey: 'payment', variableValue: paymentSummary },
      ],
    });
    if (waRes === 'sent') {
      status.whatsapp = 'sent';
    }
  } else {
    const waToken = process.env.WHATSAPP_API_TOKEN;
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const businessWa = process.env.BUSINESS_WHATSAPP_NUMBER || '919769113556';

    if (waToken && waPhoneId) {
      try {
        const waResp = await fetch(`https://graph.facebook.com/v20.0/${waPhoneId}/messages`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${waToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: businessWa,
            type: 'text',
            text: {
              body: `Atmiya Ayurveda Order ${order.reference} received from ${order.customer.fullName}. Total: INR ${order.totalAmount} (${order.paymentMethod.toUpperCase()}).`,
            },
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (waResp.ok) {
          status.whatsapp = 'sent';
        }
      } catch {
        // Keep truthful status
      }
    }
  }

  return status;
}

export async function dispatchEnquiryNotification(
  enquiry: ConsultationEnquiry,
): Promise<'sent' | 'not_configured'> {
  const targetBusinessEmail = getTargetBusinessEmail();
  const { text, html } = buildEnquiryEmailContent(enquiry);

  const feeTag = typeof enquiry.feeAmount === 'number' ? ` — ₹${enquiry.feeAmount}` : '';
  const docTag = enquiry.doctorName ? ` (${enquiry.doctorName})` : '';
  const bizResult = await sendEmailMessage({
    to: targetBusinessEmail,
    replyTo: enquiry.email,
    subject: `New Appointment ${enquiry.reference}${docTag}${feeTag} — ${enquiry.fullName}`,
    text,
    html,
  });

  if (enquiry.email && bizResult.ok) {
    const patientHeadline =
      enquiry.paymentStatus === 'paid'
        ? `Your appointment (${enquiry.reference}) with ${enquiry.doctorName || 'Atmiya Ayurveda'} on ${enquiry.preferredDate} at ${enquiry.timeSlot || 'scheduled time'} has been booked and confirmed.`
        : `Your consultation booking (${enquiry.reference}) has been received by our clinic team.`;
    await sendEmailMessage({
      to: enquiry.email,
      replyTo: targetBusinessEmail,
      subject: `Atmiya Ayurveda Appointment Confirmation (${enquiry.reference})`,
      text: `${patientHeadline}\n\n${text}`,
      html,
    }).catch(() => {});
  }

  const go4ApiKey = (process.env.WHATSAPP_API_KEY || '').trim();
  const go4SecretKey = (process.env.WHATSAPP_SECRET_KEY || '').trim();
  const go4ConsultTemplate = (process.env.WHATSAPP_CONSULT_TEMPLATE || '').trim();
  const patientPhone = normalizeWhatsAppPhone(enquiry.phone);
  if (go4ApiKey && go4SecretKey && go4ConsultTemplate && patientPhone) {
    const dateAndSlot = [enquiry.preferredDate, enquiry.timeSlot].filter(Boolean).join(' ') || 'To be confirmed';
    await sendGo4WhatsUpTemplate({
      apiKey: go4ApiKey,
      secretKey: go4SecretKey,
      templateId: go4ConsultTemplate,
      mobileNo: patientPhone,
      variablesBody: [
        { variableKey: 'name', variableValue: enquiry.fullName || 'Patient' },
        { variableKey: 'reference', variableValue: enquiry.reference },
        { variableKey: 'Doctor', variableValue: enquiry.doctorName || 'Atmiya Ayurveda Team' },
        { variableKey: 'date&slot', variableValue: dateAndSlot },
        { variableKey: 'status', variableValue: enquiry.status || 'Pending Confirmation' },
      ],
    });
  }

  return bizResult.ok ? 'sent' : 'not_configured';
}

export async function sendPasswordResetEmail(
  email: string,
  resetToken: string,
  origin: string,
): Promise<{ ok: boolean; error?: string }> {
  const cleanOrigin = (origin || '').trim().replace(/\/+$/, '');
  const resetUrl = `${cleanOrigin}/account?reset_token=${resetToken}&email=${encodeURIComponent(email)}`;
  const text = [
    `PASSWORD RESET REQUEST — ATMIYA AYURVEDA`,
    `You requested a password reset for your Atmiya Ayurveda account.`,
    `Please open the secure link below to reset your password (valid for 30 minutes):`,
    resetUrl,
    ``,
    `If you did not request this, please ignore this email. Your password will remain unchanged.`,
  ].join('\n');

  const html = `
  <div style="font-family:Georgia,serif;background:#F7F3EA;padding:28px;color:#302733;">
    <div style="max-width:540px;margin:0 auto;background:#FFFCF7;border:1px solid #D4AF37;padding:28px;">
      <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF37;margin:0;">Atmiya Ayurveda · Security</p>
      <h1 style="color:#392448;margin:6px 0 16px;font-size:24px;">Password Reset Request</h1>
      <p style="font-family:sans-serif;font-size:14px;line-height:1.6;color:#334155;">
        You requested a password reset for your Atmiya Ayurveda account associated with <strong>${escapeHtml(email)}</strong>.
      </p>
      <div style="margin:24px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 24px;background:#1E3A5F;color:#F8FAFC;text-decoration:none;border-radius:10px;font-family:sans-serif;font-size:13px;letter-spacing:1px;text-transform:uppercase;">
          Reset Your Password
        </a>
      </div>
      <p style="font-family:sans-serif;font-size:12px;color:#64748B;line-height:1.5;">
        Or copy and paste this link into your browser:<br>
        <span style="word-break:break-all;color:#2563EB;">${escapeHtml(resetUrl)}</span>
      </p>
      <p style="font-family:sans-serif;font-size:12px;color:#64748B;margin-top:20px;">
        This link expires in 30 minutes. If you did not request this, you can safely ignore this email.
      </p>
    </div>
  </div>`;

  return sendEmailMessage({
    to: email,
    subject: 'Password Reset Instructions — Atmiya Ayurveda',
    text,
    html,
  });
}

export async function sendTestNotificationEmail(): Promise<{
  ok: boolean;
  targetEmail: string;
  error?: string;
}> {
  const targetEmail = getTargetBusinessEmail();
  const res = await sendEmailMessage({
    to: targetEmail,
    subject: 'Atmiya Ayurveda — Email Notification Test',
    text: 'This is a test notification confirming that Atmiya Ayurveda purchase and consultation enquiry emails are properly configured to deliver to atmiyaayurveda@gmail.com.',
    html: `<div style="font-family:Georgia,serif;background:#F7F3EA;padding:24px;color:#302733;">
      <div style="max-width:520px;margin:0 auto;background:#FFFCF7;border:1px solid #D4AF37;padding:24px;">
        <h2 style="color:#392448;margin-top:0;">Atmiya Ayurveda Email Active</h2>
        <p style="font-family:sans-serif;font-size:14px;line-height:1.6;">
          Your server email configuration is working. All customer purchases and consultation enquiries will deliver with full details to <strong>${escapeHtml(targetEmail)}</strong>.
        </p>
      </div>
    </div>`,
  });
  return { ok: res.ok, targetEmail, error: res.error };
}

export async function sendAccountLockoutEmail(email: string): Promise<{ ok: boolean }> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail) return { ok: false };
  const text = [
    'SECURITY NOTICE — ATMIYA AYURVEDA',
    'We detected multiple unsuccessful sign-in attempts on your Atmiya Ayurveda account.',
    'As a precaution, sign-ins for your account have been temporarily paused for 15 minutes.',
    'If this was you, wait 15 minutes before trying again or reset your password via our website.',
    'If this was not you, we recommend updating your password once access resumes.',
  ].join('\n');

  const html = `<div style="font-family:Georgia,serif;background:#F7F3EA;padding:24px;color:#302733;">
    <div style="max-width:540px;margin:0 auto;background:#FFFCF7;border:1px solid #D4AF37;padding:24px;">
      <p style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#D4AF37;margin:0;">Atmiya Ayurveda · Account Security</p>
      <h2 style="color:#392448;margin:8px 0 14px;">Temporary Sign-In Lockout</h2>
      <p style="font-family:sans-serif;font-size:14px;line-height:1.6;">
        Multiple unsuccessful sign-in attempts were made for <strong>${escapeHtml(cleanEmail)}</strong>.
        As a protective measure, password sign-ins are paused for 15 minutes.
      </p>
      <p style="font-family:sans-serif;font-size:13px;color:#555;line-height:1.5;">
        If you did not initiate these attempts, please reset your password via Atmiya Ayurveda once the pause ends.
      </p>
    </div>
  </div>`;

  const res = await sendEmailMessage({
    to: cleanEmail,
    subject: 'Security Notice: Temporary Account Sign-In Pause — Atmiya Ayurveda',
    text,
    html,
  });
  return { ok: res.ok };
}
