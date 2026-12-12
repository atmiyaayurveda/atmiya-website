import type { OrderRecord } from '../src/types.ts';

export interface ShiprocketCreateInput {
  order: OrderRecord;
  email: string;
  password: string;
  pickupLocation?: string;
  weightKg: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export interface ShiprocketCreateResult {
  ok: boolean;
  notConfigured?: boolean;
  error?: string;
  shiprocket?: NonNullable<OrderRecord['shiprocket']>;
}

function normalizeIndianPhone10(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits || '9999999999';
}

function formatIstOrderDate(iso: string): string {
  const d = new Date(iso || Date.now());
  if (Number.isNaN(d.getTime())) {
    return new Date().toISOString().slice(0, 16).replace('T', ' ');
  }
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}`;
}

const tokenCache = new Map<string, { token: string; expiresAt: number }>();

export async function createShiprocketAdhocOrder(
  input: ShiprocketCreateInput,
): Promise<ShiprocketCreateResult> {
  const email = (input.email || '').trim();
  const password = (input.password || '').trim();
  if (!email || !password) {
    return {
      ok: false,
      notConfigured: true,
      error:
        'Shiprocket API credentials (SHIPROCKET_EMAIL, SHIPROCKET_PASSWORD) are not configured on the server yet.',
    };
  }

  let token = '';
  const cached = tokenCache.get(email);
  if (cached && cached.expiresAt > Date.now()) {
    token = cached.token;
  }

  if (!token) {
    try {
      const authResp = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': 'AtmiyaAyurveda/1.0',
        },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(12000),
      });
      const rawText = await authResp.text().catch(() => '');
      let authData: { token?: string; message?: string } = {};
      try {
        authData = rawText ? (JSON.parse(rawText) as { token?: string; message?: string }) : {};
      } catch {
        authData = {};
      }
      if (!authResp.ok || !authData.token) {
        tokenCache.delete(email);
        const detail = authData.message || (rawText && !rawText.trim().startsWith('<') ? rawText.slice(0, 180) : '');
        return {
          ok: false,
          error: detail
            ? `Shiprocket login failed (HTTP ${authResp.status}): ${detail}`
            : `Shiprocket login failed (HTTP ${authResp.status}). Make sure SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD are from an API User (not your main Shiprocket dashboard password).`,
        };
      }
      token = authData.token;
      tokenCache.set(email, { token, expiresAt: Date.now() + 12 * 60 * 60 * 1000 });
    } catch (err) {
      return {
        ok: false,
        error: `Could not reach Shiprocket auth API: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  const { order } = input;
  const addr = order.customer.shippingAddress;
  const nameParts = String(order.customer.fullName || 'Customer')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstName = nameParts[0] || 'Customer';
  const lastName = nameParts.slice(1).join(' ') || '.';

  const payload = {
    order_id: order.reference,
    order_date: formatIstOrderDate(order.createdAt),
    pickup_location: (input.pickupLocation || 'Primary').trim() || 'Primary',
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: [addr.houseNo, addr.street].filter(Boolean).join(', ') || 'Address not specified',
    billing_address_2: addr.landmark || '',
    billing_city: addr.city || 'Mumbai',
    billing_pincode: String(addr.pinCode || '').replace(/\D/g, '').slice(0, 6) || '400064',
    billing_state: addr.state || 'Maharashtra',
    billing_country: addr.country || 'India',
    billing_email: order.customer.email || 'contact@atmiyaayurveda.com',
    billing_phone: normalizeIndianPhone10(order.customer.phone),
    shipping_is_billing: true,
    order_items: order.items.map((item) => ({
      name: item.packSize ? `${item.name} (${item.packSize})` : item.name,
      sku: item.productId,
      units: item.quantity,
      selling_price: item.unitPrice,
      discount: 0,
      tax: 0,
      hsn: '',
    })),
    payment_method: order.paymentMethod === 'cod' ? 'COD' : 'Prepaid',
    shipping_charges: order.shippingCharge || 0,
    giftwrap_charges: 0,
    transaction_charges: 0,
    total_discount: order.discountAmount || 0,
    sub_total: order.subtotal,
    length: Math.max(1, Number(input.lengthCm) || 15),
    breadth: Math.max(1, Number(input.breadthCm) || 10),
    height: Math.max(1, Number(input.heightCm) || 8),
    weight: Math.max(0.05, Number(input.weightKg) || 0.5),
  };

  try {
    const createResp = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await createResp.json().catch(() => ({}))) as {
      order_id?: number;
      shipment_id?: number;
      status?: string;
      status_code?: number;
      awb_code?: string;
      courier_name?: string;
      message?: string;
      errors?: Record<string, string[]>;
    };

    if (!createResp.ok || !data.order_id) {
      const fieldErr = data.errors
        ? Object.entries(data.errors)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
            .join(' | ')
        : '';
      return {
        ok: false,
        error:
          fieldErr ||
          data.message ||
          `Shiprocket order creation failed (HTTP ${createResp.status}).`,
      };
    }

    return {
      ok: true,
      shiprocket: {
        orderId: data.order_id,
        shipmentId: data.shipment_id,
        awbCode: data.awb_code || undefined,
        courierName: data.courier_name || undefined,
        status: data.status || 'NEW',
        weightKg: payload.weight,
        lengthCm: payload.length,
        breadthCm: payload.breadth,
        heightCm: payload.height,
        pushedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: `Shiprocket request failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
