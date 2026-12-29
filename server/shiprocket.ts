import type { OrderRecord, OrderStatus } from '../src/types.ts';

export function mapShiprocketStatusToOrderStatus(rawStatus?: string): OrderStatus | null {
  const st = String(rawStatus || '').trim().toLowerCase();
  if (!st) return null;
  if (/\b(?:cancel\w*|rto)\b/.test(st)) return 'Cancelled';
  if (st.includes('out for delivery')) return 'Out for Delivery';
  if (/^(?:successfully )?delivered(?: successfully)?$/.test(st)) return 'Delivered';
  if (st.includes('transit')) return 'In Transit';
  if (/dispatch|shipped|picked up|pickup done|handover to courier/.test(st)) return 'Dispatched';
  if (/manifest|ready to ship|^new$|awb assigned|pickup scheduled/.test(st)) return 'Preparing';
  return null;
}

export interface ShiprocketCreateInput {
  order: OrderRecord;
  email: string;
  password: string;
  token?: string;
  proxyUrl?: string;
  pickupLocation?: string;
  weightKg: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

async function shiprocketFetch(
  targetUrl: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
  proxyUrl?: string,
): Promise<{ ok: boolean; status: number; text: () => Promise<string>; headers: { get: (k: string) => string | null } }> {
  const cleanProxy = (proxyUrl || '').trim();
  if (!cleanProxy) {
    return fetch(targetUrl, init);
  }
  const resp = await fetch(cleanProxy, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: targetUrl,
      method: init.method,
      headers: init.headers,
      body: init.body || '',
    }),
    signal: init.signal,
  });
  const text = await resp.text().catch(() => '');
  try {
    const wrapped = JSON.parse(text) as { status?: number; body?: string };
    if (typeof wrapped.status === 'number' && typeof wrapped.body === 'string') {
      const st = wrapped.status;
      return {
        ok: st >= 200 && st < 300,
        status: st,
        text: async () => wrapped.body || '',
        headers: { get: () => 'application/json' },
      };
    }
  } catch {
    // Fallback to raw response
  }
  return {
    ok: resp.ok,
    status: resp.status,
    text: async () => text,
    headers: { get: (k: string) => resp.headers.get(k) },
  };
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

function isJwtExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const payload = JSON.parse(atob(b64 + pad)) as { exp?: number };
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 <= Date.now() + 5 * 60 * 1000;
    }
    return false;
  } catch {
    return false;
  }
}

async function loginShiprocket(
  email: string,
  password: string,
  proxyUrl?: string,
  forceRefresh = false,
): Promise<{ token?: string; error?: string }> {
  if (!email || !password) {
    return { error: 'Shiprocket email/password not configured.' };
  }
  if (!forceRefresh) {
    const cached = tokenCache.get(email);
    if (cached && cached.expiresAt > Date.now()) {
      return { token: cached.token };
    }
  }
  try {
    const authResp = await shiprocketFetch(
      'https://apiv2.shiprocket.in/v1/external/auth/login',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, password }),
        signal: AbortSignal.timeout(12000),
      },
      proxyUrl,
    );
    const rawText = await authResp.text().catch(() => '');
    let authData: { token?: string; message?: string } = {};
    try {
      authData = rawText ? (JSON.parse(rawText) as { token?: string; message?: string }) : {};
    } catch {
      authData = {};
    }
    if (!authResp.ok || !authData.token) {
      tokenCache.delete(email);
      const plainText = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const detail =
        authData.message ||
        plainText.slice(0, 220) ||
        `empty body (${authResp.headers.get('content-type') || 'no content-type'})`;
      return { error: `Shiprocket login failed (HTTP ${authResp.status}): ${detail}` };
    }
    tokenCache.set(email, { token: authData.token, expiresAt: Date.now() + 12 * 60 * 60 * 1000 });
    return { token: authData.token };
  } catch (err) {
    return { error: `Could not reach Shiprocket auth API: ${err instanceof Error ? err.message : String(err)}` };
  }
}

async function resolveShiprocketToken(
  email: string,
  password: string,
  staticToken: string,
  proxyUrl?: string,
): Promise<{ token?: string; error?: string }> {
  if (staticToken && !isJwtExpired(staticToken)) {
    return { token: staticToken };
  }
  if (email && password) {
    return loginShiprocket(email, password, proxyUrl, false);
  }
  return staticToken ? { token: staticToken } : { error: 'Shiprocket credentials are not configured.' };
}

export async function createShiprocketAdhocOrder(
  input: ShiprocketCreateInput,
): Promise<ShiprocketCreateResult> {
  const email = (input.email || '').trim();
  const password = (input.password || '').trim();
  const staticToken = (input.token || '').replace(/[\r\n\s"']+/g, '');
  if (!staticToken && (!email || !password)) {
    return {
      ok: false,
      notConfigured: true,
      error:
        'Shiprocket API credentials (SHIPROCKET_EMAIL & SHIPROCKET_PASSWORD, or SHIPROCKET_TOKEN) are not configured on the server yet.',
    };
  }

  const resolved = await resolveShiprocketToken(email, password, staticToken, input.proxyUrl);
  if (!resolved.token) {
    return { ok: false, error: resolved.error || 'Could not authenticate with Shiprocket.' };
  }
  let token = resolved.token;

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
    const sendCreate = async (authToken: string) =>
      shiprocketFetch(
        'https://apiv2.shiprocket.in/v1/external/orders/create/adhoc',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
        },
        input.proxyUrl,
      );

    let createResp = await sendCreate(token);
    if (createResp.status === 401 && email && password) {
      const refreshed = await loginShiprocket(email, password, input.proxyUrl, true);
      if (refreshed.token) {
        token = refreshed.token;
        createResp = await sendCreate(token);
      }
    }
    const rawCreateText = await createResp.text().catch(() => '');
    let data: {
      order_id?: number;
      shipment_id?: number;
      status?: string;
      status_code?: number;
      awb_code?: string;
      courier_name?: string;
      message?: string;
      errors?: Record<string, string[]>;
    } = {};
    try {
      data = rawCreateText ? (JSON.parse(rawCreateText) as typeof data) : {};
    } catch {
      data = {};
    }

    if (!createResp.ok || !data.order_id) {
      const fieldErr = data.errors
        ? Object.entries(data.errors)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
            .join(' | ')
        : '';
      const plainText = rawCreateText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return {
        ok: false,
        error:
          fieldErr ||
          data.message ||
          (plainText ? `Shiprocket order creation failed (HTTP ${createResp.status}): ${plainText.slice(0, 200)}` : `Shiprocket order creation failed (HTTP ${createResp.status}).`),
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

export interface ShiprocketTrackingInfo {
  currentStatus?: string;
  shiprocketOrderId?: number | string;
  shipmentId?: number | string;
  courierName?: string;
  awbCode?: string;
  etd?: string;
  trackUrl?: string;
  activities: Array<{ date: string; activity: string; location: string }>;
}

export async function fetchShiprocketTracking(params: {
  email: string;
  password: string;
  token?: string;
  proxyUrl?: string;
  awbCode?: string;
  shipmentId?: number | string;
  shiprocketOrderId?: number | string;
  orderReference?: string;
}): Promise<ShiprocketTrackingInfo | null> {
  const email = (params.email || '').trim();
  const password = (params.password || '').trim();
  const staticToken = (params.token || '').replace(/[\r\n\s"']+/g, '');
  if (!staticToken && (!email || !password)) return null;

  const resolved = await resolveShiprocketToken(email, password, staticToken, params.proxyUrl);
  if (!resolved.token) return null;
  const token = resolved.token;

  let trackUrlEndpoint = '';
  if (params.awbCode) {
    trackUrlEndpoint = `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${encodeURIComponent(params.awbCode)}`;
  } else if (params.shipmentId) {
    trackUrlEndpoint = `https://apiv2.shiprocket.in/v1/external/courier/track/shipment/${encodeURIComponent(String(params.shipmentId))}`;
  } else if (params.orderReference) {
    trackUrlEndpoint = `https://apiv2.shiprocket.in/v1/external/courier/track?order_id=${encodeURIComponent(params.orderReference)}`;
  } else {
    return null;
  }

  try {
    const resp = await shiprocketFetch(
      trackUrlEndpoint,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(8000),
      },
      params.proxyUrl,
    );
    type ShiprocketTrackResp = {
      tracking_data?: {
        track_url?: string;
        etd?: string;
        shipment_track?: Array<{
          current_status?: string;
          courier_name?: string;
          awb_code?: string;
          shipment_id?: number | string;
          order_id?: number | string;
          edd?: string;
        }>;
        shipment_track_activities?: Array<{
          date?: string;
          activity?: string;
          location?: string;
        }>;
      };
    };
    let raw: ShiprocketTrackResp | null = null;
    if (resp.ok) {
      const respText = await resp.text().catch(() => '');
      try {
        const data = respText ? JSON.parse(respText) as ShiprocketTrackResp | ShiprocketTrackResp[] : null;
        raw = Array.isArray(data) ? data.find((shipment) => shipment.tracking_data?.shipment_track?.length) ?? null : data;
      } catch {
        raw = null;
      }
    }

    const td = raw?.tracking_data;
    const firstTrack = Array.isArray(td?.shipment_track) ? td.shipment_track[0] : undefined;
    if (td && (firstTrack || (Array.isArray(td.shipment_track_activities) && td.shipment_track_activities.length > 0))) {
      const awb = firstTrack?.awb_code || params.awbCode;
      return {
        currentStatus: firstTrack?.current_status || td.shipment_track_activities?.[0]?.activity,
        shiprocketOrderId: firstTrack?.order_id || params.shiprocketOrderId,
        shipmentId: firstTrack?.shipment_id || params.shipmentId,
        courierName: firstTrack?.courier_name || undefined,
        awbCode: awb || undefined,
        etd: td.etd || firstTrack?.edd || undefined,
        trackUrl: td.track_url || (awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : undefined),
        activities: Array.isArray(td.shipment_track_activities)
          ? td.shipment_track_activities.slice(0, 12).map((a) => ({
              date: a.date || '',
              activity: a.activity || '',
              location: a.location || '',
            }))
          : [],
      };
    }

    if (params.shiprocketOrderId) {
      const orderResp = await shiprocketFetch(
        `https://apiv2.shiprocket.in/v1/external/orders/show/${encodeURIComponent(String(params.shiprocketOrderId))}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(8000),
        },
        params.proxyUrl,
      );
      if (orderResp.ok) {
        const orderText = await orderResp.text().catch(() => '');
        const orderJson = (orderText ? JSON.parse(orderText) : null) as {
          data?: {
            id?: number;
            status?: string;
            status_code?: number;
            shipments?: Array<{
              id?: number;
              awb?: string;
              courier?: string;
              etd?: string;
              status?: string;
            }>;
          };
        } | null;
        const d = orderJson?.data;
        const sh = Array.isArray(d?.shipments) ? d.shipments[0] : undefined;
        if (d) {
          const awb = sh?.awb || params.awbCode;
          const fallbackStatus =
            mapShiprocketStatusToOrderStatus(sh?.status) ? sh?.status : d.status || sh?.status;
          return {
            currentStatus: fallbackStatus,
            shiprocketOrderId: d.id || params.shiprocketOrderId,
            shipmentId: sh?.id || params.shipmentId,
            courierName: sh?.courier || undefined,
            awbCode: awb || undefined,
            etd: sh?.etd || undefined,
            trackUrl: awb ? `https://shiprocket.co/tracking/${encodeURIComponent(awb)}` : undefined,
            activities: [],
          };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}
