import type { OrderRecord } from '../src/types.ts';
import {
  applyShipmentUpdate,
  type AdminOrderUpdate,
  fetchOrderShipment,
  hasPendingShipmentNotification,
  isActiveShipment,
  readShiprocketWebhook,
} from '../server/shiprocketSync.ts';
import { cleanEnv } from './crypto.ts';
import {
  loadActiveShipmentOrdersD1,
  loadOrderByIdD1,
  loadOrderByReferenceD1,
  saveOrderD1,
} from './d1.ts';
import { dispatchOrderStatusUpdateCf } from './notifications.ts';
import type { D1Database, Env } from './types.ts';

export async function updateShiprocketOrder(
  env: Env,
  dbOrToken: D1Database | string,
  id: string,
  options: { webhook?: ReturnType<typeof readShiprocketWebhook>; adminUpdate?: AdminOrderUpdate } = {},
) {
  const db = typeof dbOrToken === 'string' ? env.DB : dbOrToken;
  if (!db) return null;
  const { webhook, adminUpdate } = options;
  const read = async () => {
    const order = await loadOrderByIdD1(db, id);
    if (!order) return null;
    const prevUpdatedAt = order.updatedAt;
    return {
      order,
      save: async (patch: Partial<OrderRecord>) => {
        const latest = await loadOrderByIdD1(db, id);
        if (!latest || latest.updatedAt !== prevUpdatedAt) return false;
        const merged: OrderRecord = { ...latest, ...patch };
        await saveOrderD1(db, merged);
        return true;
      },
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

export async function findShiprocketOrder(db: D1Database, body: Record<string, unknown>) {
  for (const value of [body.channel_order_id, body.order_id]) {
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const reference = String(value).trim().toUpperCase().slice(0, 80);
    if (!reference) continue;
    const match = await loadOrderByReferenceD1(db, reference);
    if (match) return match.id;
  }

  const tracking = readShiprocketWebhook(body);
  const candidates = new Set<string>();
  for (const val of [tracking.awbCode, tracking.shipmentId, tracking.shiprocketOrderId, body.order_id]) {
    if (typeof val === 'string' || typeof val === 'number') {
      const s = String(val).trim();
      if (s) candidates.add(s);
    }
  }
  if (candidates.size === 0) return null;

  const active = await loadActiveShipmentOrdersD1(db);
  for (const o of active) {
    if (
      (o.shiprocket?.awbCode && candidates.has(String(o.shiprocket.awbCode))) ||
      (o.shiprocket?.shipmentId && candidates.has(String(o.shiprocket.shipmentId))) ||
      (o.shiprocket?.orderId && candidates.has(String(o.shiprocket.orderId)))
    ) {
      return o.id;
    }
  }
  return null;
}

export async function syncShiprocketOrders(env: Env): Promise<void> {
  const db = env.DB;
  if (!db) return;
  const orders = await loadActiveShipmentOrdersD1(db);
  const batch: Promise<void>[] = [];
  for (const order of orders) {
    if (!isActiveShipment(order) && !hasPendingShipmentNotification(order)) continue;
    batch.push(updateShiprocketOrder(env, db, order.id).then((result) => {
      if (result && !result.synced && isActiveShipment(result.order)) {
        console.warn('Shiprocket tracking unavailable for order', order.id);
      }
    }).catch((error) => console.error('Scheduled shipment sync failed for order', order.id, error)));
    if (batch.length === 4) await Promise.all(batch.splice(0));
  }
  await Promise.all(batch);
}
