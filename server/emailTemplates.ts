import type { ConsultationEnquiry, OrderRecord } from '../src/types.ts';

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function resolveEmailAssetUrl(raw: string | null | undefined, baseUrl: string): string | null {
  const val = String(raw || '').trim();
  if (!val || val.startsWith('data:')) return null;
  if (/^https?:\/\//i.test(val)) return val;
  if (val.startsWith('/')) return `${baseUrl}${val}`;
  return `${baseUrl}/${val}`;
}

function getOrderHeadline(order: OrderRecord): { title: string; subtitle: string } {
  const st = (order.status || '').toLowerCase();
  if (st === 'out for delivery') {
    return {
      title: 'Your order is out for delivery',
      subtitle: 'Our delivery partner is on the way to deliver your Atmiya Ayurveda order today.',
    };
  }
  if (st === 'in transit') {
    return {
      title: 'Your order is in transit',
      subtitle: 'Your shipment is moving through the courier network. You can track live progress below.',
    };
  }
  if (st === 'dispatched') {
    return {
      title: 'Your order is on the way',
      subtitle: 'Your order has been dispatched. You can view your order details using the button below.',
    };
  }
  if (st === 'delivered') {
    return {
      title: 'Your order has been delivered',
      subtitle: 'We hope our formulations support your wellness journey. You can view your order details below.',
    };
  }
  if (st === 'preparing') {
    return {
      title: 'Your order is being prepared',
      subtitle: 'Our team is carefully preparing your formulations. You can view your order details below.',
    };
  }
  if (st === 'cancelled' || st === 'payment failed') {
    return {
      title: `Order ${order.status}`,
      subtitle: 'Please reach out to our team if you need any assistance with this order.',
    };
  }
  return {
    title: 'Thank you for your order',
    subtitle: "We've received your order and are preparing it with care. You can view your order using the button below.",
  };
}

export function buildTrayaOrderEmailHtml(
  order: OrderRecord,
  options: { isBusinessCopy?: boolean; origin?: string } = {},
): string {
  const baseUrl = (options.origin || 'https://atmiyaayurveda.com').replace(/\/+$/, '');
  const { title, subtitle } = options.isBusinessCopy
    ? {
        title: `New order from ${order.customer.fullName}`,
        subtitle: `Payment: ${order.paymentMethod.toUpperCase()} (${order.paymentStatus}) · Status: ${order.status}`,
      }
    : getOrderHeadline(order);

  const addr = order.customer.shippingAddress;
  const addressLine = [
    addr.houseNo,
    addr.street,
    addr.landmark,
    addr.city,
    addr.state,
    addr.pinCode,
    addr.country,
  ]
    .filter(Boolean)
    .join(', ');

  const itemRows = order.items
    .map((item) => {
      const imgUrl = resolveEmailAssetUrl(item.imageUrl, baseUrl);
      const thumbHtml = imgUrl
        ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.name)}" width="52" height="52" style="display:block;width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid #E5DEC9;background:#FAF8F4;" />`
        : `<div style="width:52px;height:52px;border-radius:8px;background:#F4EFE6;border:1px solid #E5DEC9;color:#392448;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:700;line-height:52px;text-align:center;">
            ${escapeHtml(getInitials(item.name))}
          </div>`;
      return `
      <tr>
        <td style="padding:12px 0;vertical-align:middle;width:60px;">
          ${thumbHtml}
        </td>
        <td style="padding:12px 12px 12px 8px;vertical-align:middle;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
          <div style="font-size:14px;line-height:1.45;color:#1F2937;">
            <strong style="font-weight:600;color:#111827;">${escapeHtml(item.name)}</strong>
            ${item.packSize ? `<span style="color:#4B5563;"> | ${escapeHtml(item.packSize)}</span>` : ''}
            <span style="font-weight:600;color:#111827;"> &times; ${item.quantity}</span>
          </div>
        </td>
        <td style="padding:12px 0;vertical-align:middle;text-align:right;white-space:nowrap;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;font-weight:600;color:#111827;">
          &#8377;${item.lineTotal.toLocaleString('en-IN')}
        </td>
      </tr>`;
    })
    .join('');

  const ctaUrl = options.isBusinessCopy ? `${baseUrl}/account` : `${baseUrl}/account`;
  const ctaLabel = options.isBusinessCopy ? 'View order in dashboard' : 'View your order';

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F6F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1F2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F6F2;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border-radius:12px;border:1px solid #EAE5D9;overflow:hidden;">
          <tr>
            <td style="padding:32px 28px 16px;">
              <div style="margin:0 0 24px;">
                <img src="${escapeHtml(`${baseUrl}/atmiya-email-logo.png`)}" alt="Atmiya Ayurveda" width="115" style="display:block;height:auto;max-width:115px;border:0;" />
              </div>
              <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#8B6F2E;margin:0 0 8px;">
                ORDER ${escapeHtml(order.reference)}
              </div>
              <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:600;color:#111827;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.55;color:#4B5563;">
                ${escapeHtml(subtitle)}
              </p>

              <a href="${escapeHtml(ctaUrl)}" style="display:block;width:100%;box-sizing:border-box;background:#392448;color:#FFFFFF;text-decoration:none;text-align:center;font-size:14px;font-weight:600;padding:14px 20px;border-radius:8px;">
                ${escapeHtml(ctaLabel)}
              </a>

              <div style="text-align:center;margin:14px 0 20px;font-size:13px;color:#6B7280;">
                or <a href="${escapeHtml(`${baseUrl}/shop`)}" style="color:#392448;text-decoration:underline;font-weight:500;">Visit our store</a>
              </div>

              <div style="font-size:12px;line-height:1.6;color:#4B5563;background:#FAF8F4;border:1px solid #EFECE4;border-radius:8px;padding:12px 14px;">
                <div><strong>Payment:</strong> ${escapeHtml(order.paymentMethod.toUpperCase())} (${escapeHtml(order.paymentStatus)})</div>
                ${order.cashfreePaymentId ? `<div><strong>Payment ID:</strong> ${escapeHtml(order.cashfreePaymentId)}</div>` : ''}
                ${options.isBusinessCopy ? `<div><strong>Customer:</strong> ${escapeHtml(order.customer.fullName)} &middot; ${escapeHtml(order.customer.phone)} &middot; ${escapeHtml(order.customer.email)}</div>` : ''}
                <div><strong>Delivery Address:</strong> ${escapeHtml(addressLine)}</div>
                ${order.customer.orderNotes ? `<div><strong>Notes:</strong> ${escapeHtml(order.customer.orderNotes)}</div>` : ''}
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:12px 28px 24px;">
              <div style="font-size:16px;font-weight:600;color:#111827;margin:8px 0 6px;">
                Items in this order
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                ${itemRows}
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #E5E7EB;margin-top:8px;padding-top:12px;font-size:13px;color:#4B5563;">
                <tr>
                  <td style="padding:4px 0;">Subtotal</td>
                  <td style="padding:4px 0;text-align:right;">&#8377;${order.subtotal.toLocaleString('en-IN')}</td>
                </tr>
                ${
                  order.discountAmount > 0
                    ? `<tr><td style="padding:4px 0;">Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</td><td style="padding:4px 0;text-align:right;color:#15803D;">-&#8377;${order.discountAmount.toLocaleString('en-IN')}</td></tr>`
                    : ''
                }
                <tr>
                  <td style="padding:4px 0;">Shipping</td>
                  <td style="padding:4px 0;text-align:right;">&#8377;${order.shippingCharge.toLocaleString('en-IN')}</td>
                </tr>
                ${
                  order.taxAmount > 0
                    ? `<tr><td style="padding:4px 0;">Tax</td><td style="padding:4px 0;text-align:right;">&#8377;${order.taxAmount.toLocaleString('en-IN')}</td></tr>`
                    : ''
                }
                <tr>
                  <td style="padding:10px 0 0;font-size:15px;font-weight:700;color:#111827;border-top:1px solid #E5E7EB;">Total</td>
                  <td style="padding:10px 0 0;font-size:15px;font-weight:700;color:#111827;text-align:right;border-top:1px solid #E5E7EB;">&#8377;${order.totalAmount.toLocaleString('en-IN')}</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 28px 28px;border-top:1px solid #E5E7EB;font-size:12px;line-height:1.6;color:#6B7280;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:contact@atmiyaayurveda.com" style="color:#392448;text-decoration:underline;">contact@atmiyaayurveda.com</a>
              or WhatsApp <a href="https://wa.me/919769365699" style="color:#392448;text-decoration:underline;">+91 97693 65699</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildTrayaConsultationEmailHtml(
  enq: ConsultationEnquiry,
  options: { isBusinessCopy?: boolean; origin?: string } = {},
): string {
  const baseUrl = (options.origin || 'https://atmiyaayurveda.com').replace(/\/+$/, '');
  const isGeneralEnquiry = !enq.preferredDate;
  const title = options.isBusinessCopy
    ? isGeneralEnquiry
      ? `New general enquiry: ${enq.fullName}`
      : `New consultation: ${enq.fullName}`
    : isGeneralEnquiry
    ? 'We received your enquiry'
    : enq.paymentStatus === 'paid'
    ? 'Your consultation is confirmed'
    : 'Consultation request received';

  const subtitle = options.isBusinessCopy
    ? `Status: ${enq.status}${enq.paymentStatus ? ` · Payment: ${enq.paymentStatus.toUpperCase()}` : ''}`
    : isGeneralEnquiry
    ? 'Thank you for reaching out to Atmiya Ayurveda. Our clinic team will review your message shortly.'
    : 'Thank you for booking with Atmiya Ayurveda. You can view your appointment details using the button below.';

  const modeDisplay =
    enq.consultationMode === 'video'
      ? enq.isFollowUp
        ? 'Online Video Consultation (Follow-up)'
        : 'Online Video Consultation'
      : enq.consultationMode === 'in-person'
      ? 'In-Person Consultation (Mumbai)'
      : enq.consultationType;

  const details: Array<[string, string]> = isGeneralEnquiry
    ? [
        ['Name', enq.fullName],
        ['Topic', enq.consultationType || 'General Enquiry'],
        ['Status', enq.status],
      ]
    : [
        ['Patient', enq.fullName],
        ['Doctor', enq.doctorName || 'Atmiya Ayurveda Team'],
        ['Date & Slot', [enq.preferredDate, enq.timeSlot].filter(Boolean).join(' · ') || 'To be confirmed'],
        ['Mode', modeDisplay],
        ['Status', enq.status],
      ];
  if (typeof enq.feeAmount === 'number') {
    details.push(['Consultation Fee', `₹${enq.feeAmount.toLocaleString('en-IN')}`]);
  }
  if (options.isBusinessCopy) {
    details.push(['Phone', enq.phone]);
    if (enq.email) details.push(['Email', enq.email]);
    if (enq.city) details.push(['City', enq.city]);
    if (enq.message) details.push(['Notes', enq.message]);
  }

  const detailRows = details
    .map(
      ([label, val]) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #F3F4F6;color:#6B7280;font-size:13px;width:38%;">${escapeHtml(label)}</td>
        <td style="padding:8px 0;border-bottom:1px solid #F3F4F6;color:#111827;font-size:13px;font-weight:600;text-align:right;">${escapeHtml(val)}</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F6F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1F2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F6F2;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#FFFFFF;border-radius:12px;border:1px solid #EAE5D9;overflow:hidden;">
          <tr>
            <td style="padding:32px 28px 16px;">
              <div style="margin:0 0 24px;">
                <img src="${escapeHtml(`${baseUrl}/atmiya-email-logo.png`)}" alt="Atmiya Ayurveda" width="115" style="display:block;height:auto;max-width:115px;border:0;" />
              </div>
              <div style="font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#8B6F2E;margin:0 0 8px;">
                ${isGeneralEnquiry ? 'GENERAL ENQUIRY' : 'CONSULTATION'} ${escapeHtml(enq.reference)}
              </div>
              <h1 style="margin:0 0 10px;font-size:24px;line-height:1.25;font-weight:600;color:#111827;">
                ${escapeHtml(title)}
              </h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.55;color:#4B5563;">
                ${escapeHtml(subtitle)}
              </p>

              <a href="${escapeHtml(`${baseUrl}/account`)}" style="display:block;width:100%;box-sizing:border-box;background:#392448;color:#FFFFFF;text-decoration:none;text-align:center;font-size:14px;font-weight:600;padding:14px 20px;border-radius:8px;">
                View your appointment
              </a>

              <div style="text-align:center;margin:14px 0 8px;font-size:13px;color:#6B7280;">
                or <a href="${escapeHtml(`${baseUrl}/consultations`)}" style="color:#392448;text-decoration:underline;font-weight:500;">Visit consultations page</a>
              </div>
            </td>
          </tr>

          <tr>
            <td style="padding:8px 28px 24px;">
              <div style="font-size:16px;font-weight:600;color:#111827;margin:8px 0 6px;">
                Appointment details
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                ${detailRows}
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 28px 28px;border-top:1px solid #E5E7EB;font-size:12px;line-height:1.6;color:#6B7280;">
              If you have any questions, reply to this email or contact us at
              <a href="mailto:contact@atmiyaayurveda.com" style="color:#392448;text-decoration:underline;">contact@atmiyaayurveda.com</a>
              or WhatsApp <a href="https://wa.me/919769365699" style="color:#392448;text-decoration:underline;">+91 97693 65699</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
