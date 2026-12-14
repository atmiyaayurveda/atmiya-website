import type { OrderRecord, OrderStatus } from '../src/types.ts';
import { fetchShiprocketTracking, mapShiprocketStatusToOrderStatus } from './shiprocket.ts';
import type { ShiprocketTrackingInfo } from './shiprocket.ts';

type Shipment = NonNullable<OrderRecord['shiprocket']>;
type Tracking = Omit<ShiprocketTrackingInfo, 'activities'>;
type OrderPatch = Partial<Pick<OrderRecord, 'shiprocket' | 'status' | 'updatedAt'>>;
type OrderSnapshot = {
  order: OrderRecord;
  save: (patch: OrderPatch) => boolean | Promise<boolean>;
};
type SendStatus = (
  order: OrderRecord,
  channels: { email: boolean; whatsapp: boolean },
) => Promise<{ customerEmail: string; whatsapp: string }>;

export const SHIPROCKET_SYNC_INTERVAL = 5 * 60 * 1000;
const notificationRetryDelay = 15 * 60 * 1000;

const shippingProgress: OrderStatus[] = [
  'Preparing', 'Dispatched', 'In Transit', 'Out for Delivery', 'Delivered',
];

export function isActiveShipment(order: OrderRecord): boolean {
  return Boolean(order.shiprocket?.orderId || order.shiprocket?.shipmentId || order.shiprocket?.awbCode)
    && order.status !== 'Delivered' && order.status !== 'Cancelled';
}

export function hasPendingShipmentNotification(order: OrderRecord): boolean {
  const delivery = order.shiprocket?.statusNotification;
  return Boolean(delivery && delivery.status === order.status && delivery.retryAfter <= Date.now()
    && (!delivery.emailSent || !delivery.whatsappSent));
}

export function readShiprocketWebhook(body: Record<string, unknown>): Tracking {
  const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 120) : undefined;
  const id = (value: unknown) => typeof value === 'number' ? value : text(value);
  return {
    currentStatus: text(body.current_status ?? body.shipment_status ?? body.order_status ?? body.status),
    shiprocketOrderId: id(body.sr_order_id),
    shipmentId: id(body.shipment_id),
    awbCode: text(body.awb),
    courierName: text(body.courier_name),
  };
}

export function fetchOrderShipment(
  order: OrderRecord,
  credentials: Pick<Parameters<typeof fetchShiprocketTracking>[0], 'email' | 'password' | 'token' | 'proxyUrl'>,
) {
  return fetchShiprocketTracking({
    ...credentials,
    awbCode: order.shiprocket?.awbCode,
    shipmentId: order.shiprocket?.shipmentId,
    shiprocketOrderId: order.shiprocket?.orderId,
    orderReference: order.reference,
  });
}

export async function applyShipmentUpdate(
  read: () => Promise<OrderSnapshot | null>,
  tracking: Tracking | null,
  send: SendStatus,
  expectedShipment?: Shipment,
) {
  const snapshot = await read();
  if (!snapshot) return null;
  const { order } = snapshot;
  const previous = order.shiprocket;
  if (expectedShipment && (previous?.orderId !== expectedShipment.orderId
    || previous?.shipmentId !== expectedShipment.shipmentId || previous?.awbCode !== expectedShipment.awbCode)) {
    return { order, statusChanged: false };
  }
  const mappedStatus = mapShiprocketStatusToOrderStatus(tracking?.currentStatus);
  const currentProgress = shippingProgress.indexOf(order.status);
  const incomingProgress = mappedStatus ? shippingProgress.indexOf(mappedStatus) : -1;
  const staleStatus = mappedStatus && mappedStatus !== order.status && (
    order.status === 'Cancelled' || order.status === 'Delivered'
    || (incomingProgress >= 0 && incomingProgress < currentProgress)
  );
  const status = mappedStatus && !staleStatus ? mappedStatus : order.status;
  const statusChanged = status !== order.status;
  const shiprocket: Shipment = {
    ...previous,
    ...(tracking?.shiprocketOrderId ? { orderId: tracking.shiprocketOrderId } : {}),
    ...(tracking?.shipmentId ? { shipmentId: tracking.shipmentId } : {}),
    ...(tracking?.awbCode ? { awbCode: tracking.awbCode } : {}),
    ...(tracking?.courierName ? { courierName: tracking.courierName } : {}),
    ...(tracking?.currentStatus && !staleStatus ? { status: tracking.currentStatus } : {}),
  };

  if (statusChanged) {
    shiprocket.statusNotification = {
      status,
      emailSent: !order.customer.email,
      whatsappSent: !order.customer.phone,
      retryAfter: 0,
    };
  }
  const delivery = shiprocket.statusNotification = shiprocket.statusNotification
    ? { ...shiprocket.statusNotification } : undefined;
  const shouldSend = delivery && delivery.status === status && delivery.retryAfter <= Date.now()
    && (!delivery.emailSent || !delivery.whatsappSent);
  if (shouldSend) {
    delivery.retryAfter = Date.now() + notificationRetryDelay;
  }
  if (!shouldSend && !statusChanged && JSON.stringify(previous ?? {}) === JSON.stringify(shiprocket)) {
    return { order, statusChanged: false };
  }

  const patch = { status, shiprocket, updatedAt: new Date().toISOString() };
  if (!await snapshot.save(patch)) {
    throw new Error('Could not save the shipment update. A concurrent update or database error prevented the write.');
  }
  const updatedOrder = { ...order, ...patch };
  if (shouldSend) {
    const result = await send(updatedOrder, { email: !delivery.emailSent, whatsapp: !delivery.whatsappSent });
    const latest = await read();
    const latestDelivery = latest?.order.shiprocket?.statusNotification;
    if (latest && latestDelivery?.status === status && latestDelivery.retryAfter === delivery.retryAfter) {
      const saved = await latest.save({
        shiprocket: {
          ...latest.order.shiprocket,
          statusNotification: {
            ...latestDelivery,
            emailSent: delivery.emailSent || result.customerEmail === 'sent',
            whatsappSent: delivery.whatsappSent || result.whatsapp === 'sent',
          },
        },
      });
      if (saved) {
        delivery.emailSent ||= result.customerEmail === 'sent';
        delivery.whatsappSent ||= result.whatsapp === 'sent';
      }
    }
  }
  return { order: updatedOrder, statusChanged };
}
