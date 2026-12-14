import type { OrderRecord } from '../src/types.ts';
import {
  applyShipmentUpdate,
  type AdminOrderUpdate,
  fetchOrderShipment,
  hasPendingShipmentNotification,
  isActiveShipment,
  readShiprocketWebhook,
} from '../server/shiprocketSync.ts';
import { cleanEnv, getServiceAccountAccessToken } from './crypto.ts';
import { fsGetVersionedDoc, fsPatchDoc, fsQueryEq, listShipmentOrders } from './firestore.ts';
import { dispatchOrderStatusUpdateCf } from './notifications.ts';
import type { Env } from './types.ts';

export async function updateShiprocketOrder(
  env: Env,
  token: string,
  id: string,
  options: { webhook?: ReturnType<typeof readShiprocketWebhook>; adminUpdate?: AdminOrderUpdate } = {},
) {
  const { webhook, adminUpdate } = options;
  const path = `/orders/${encodeURIComponent(id)}`;
  const read = async () => {
    const doc = await fsGetVersionedDoc(path, token);
    if (!doc?.updateTime) return null;
    return {
      order: doc.data as unknown as OrderRecord,
      save: (patch: Partial<OrderRecord>) => fsPatchDoc(path, patch, token, doc.updateTime),
    };
  };
  const snapshot = await read();
  if (!snapshot) return null;
  const { order } = snapshot;
  const tracking = webhook ?? (!adminUpdate && isActiveShipment(order)
    ? await fetchOrderShipment(order, {
      email: cleanEnv(env.SHIPROCKET_EMAIL),
      password: cleanEnv(env.SHIPROCKET_PASSWORD),
      token: cleanEnv(env.SHIPROCKET_TOKEN),
      proxyUrl: cleanEnv(env.SHIPROCKET_PROXY_URL),
    })
    : null);
  // Reuse the initial read for a webhook or notification-only retry. The write
  // precondition protects it if another invocation changes the order first.
  let initial = tracking === webhook || !tracking ? snapshot : null;
  const updated = await applyShipmentUpdate(async () => {
    if (!initial) return read();
    const current = initial;
    initial = null;
    return current;
  }, tracking, (current, channels) => dispatchOrderStatusUpdateCf(env, current, channels),
  { expectedShipment: webhook || adminUpdate ? undefined : order.shiprocket, adminUpdate });
  return updated ? { ...updated, synced: Boolean(tracking) } : null;
}

export async function findShiprocketOrder(token: string, body: Record<string, unknown>) {
  for (const value of [body.channel_order_id, body.order_id]) {
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const reference = String(value).trim().toUpperCase().slice(0, 80);
    if (!reference) continue;
    const [match] = await fsQueryEq('orders', 'reference', reference, token, 1);
    if (match) return match.id;
  }

  const tracking = readShiprocketWebhook(body);
  const fields = [
    ['shiprocket.awbCode', tracking.awbCode],
    ['shiprocket.shipmentId', tracking.shipmentId],
    ['shiprocket.orderId', tracking.shiprocketOrderId],
    ['shiprocket.orderId', body.order_id],
  ] as const;
  for (const [field, value] of fields) {
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    const candidates = typeof value === 'string' && /^\d+$/.test(value) && field !== 'shiprocket.awbCode'
      ? [value, Number(value)]
      : typeof value === 'number' ? [value, String(value)] : [value];
    for (const candidate of candidates) {
      const [match] = await fsQueryEq('orders', field, candidate, token, 1);
      if (match) return match.id;
    }
  }
  return null;
}

export async function syncShiprocketOrders(env: Env): Promise<void> {
  const token = await getServiceAccountAccessToken(env);
  if (!token) throw new Error('Firestore service account is required for scheduled shipment sync.');
  const batch: Promise<void>[] = [];
  for await (const { id, order } of listShipmentOrders(token)) {
    if (!isActiveShipment(order) && !hasPendingShipmentNotification(order)) continue;
    batch.push(updateShiprocketOrder(env, token, id).then((result) => {
      if (result && !result.synced && isActiveShipment(result.order)) {
        console.warn('Shiprocket tracking unavailable for order', id);
      }
    }).catch((error) => console.error('Scheduled shipment sync failed for order', id, error)));
    if (batch.length === 4) await Promise.all(batch.splice(0));
  }
  await Promise.all(batch);
}
