import { ORDER_STATUSES } from '../src/types.ts';
import type { OrderRecord, OrderStatus } from '../src/types.ts';
import { fetchShiprocketTracking, mapShiprocketStatusToOrderStatus } from './shiprocket.ts';
import type { ShiprocketTrackingInfo } from './shiprocket.ts';

type Shipment = NonNullable<OrderRecord['shiprocket']>;
type Tracking = Omit<ShiprocketTrackingInfo, 'activities'>;
export type AdminOrderUpdate = Partial<Pick<OrderRecord, 'status' | 'paymentStatus'>>;
type OrderPatch = AdminOrderUpdate & Partial<Pick<OrderRecord, 'shiprocket' | 'notificationStatus' | 'updatedAt'>>;

export function readAdminOrderUpdate(body: Record<string, unknown>): AdminOrderUpdate | null {
  const { status, paymentStatus } = body;
  if (status !== undefined && !ORDER_STATUSES.some((value) => value === status)) return null;
  if (paymentStatus !== undefined && !['pending', 'paid', 'failed', 'cod_pending'].some((value) => value === paymentStatus)) return null;
  return { status: status as OrderStatus | undefined, paymentStatus: paymentStatus as OrderRecord['paymentStatus'] | undefined };
}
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
  const delivery = order.notificationStatus?.statusUpdate ?? order.shiprocket?.statusNotification;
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
  options: { expectedShipment?: Shipment; adminUpdate?: AdminOrderUpdate } = {},
) {
  const { expectedShipment, adminUpdate } = options;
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
  const status = adminUpdate?.status ?? (mappedStatus && !staleStatus ? mappedStatus : order.status);
  const statusChanged = status !== order.status;
  const shiprocket: Shipment = {
    ...previous,
    ...(tracking?.shiprocketOrderId ? { orderId: tracking.shiprocketOrderId } : {}),
    ...(tracking?.shipmentId ? { shipmentId: tracking.shipmentId } : {}),
    ...(tracking?.awbCode ? { awbCode: tracking.awbCode } : {}),
    ...(tracking?.courierName ? { courierName: tracking.courierName } : {}),
    ...(tracking?.currentStatus && !staleStatus ? { status: tracking.currentStatus } : {}),
  };

  const priorDelivery = order.notificationStatus?.statusUpdate ?? previous?.statusNotification;
  const delivery = statusChanged
    ? { status, emailSent: !order.customer.email, whatsappSent: !order.customer.phone, retryAfter: 0 }
    : priorDelivery ? { ...priorDelivery } : undefined;
  const shouldSend = delivery && delivery.status === status && delivery.retryAfter <= Date.now()
    && (!delivery.emailSent || !delivery.whatsappSent) && (statusChanged || !adminUpdate);
  if (shouldSend) delivery.retryAfter = Date.now() + notificationRetryDelay;

  const patch: OrderPatch = {};
  if (statusChanged) patch.status = status;
  if (adminUpdate?.paymentStatus && adminUpdate.paymentStatus !== order.paymentStatus) {
    patch.paymentStatus = adminUpdate.paymentStatus;
  }
  if (JSON.stringify(previous ?? {}) !== JSON.stringify(shiprocket)) patch.shiprocket = shiprocket;
  if (statusChanged || shouldSend) {
    patch.notificationStatus = { ...order.notificationStatus, statusUpdate: delivery };
  }
  if (Object.keys(patch).length === 0) return { order, statusChanged: false };
  patch.updatedAt = new Date().toISOString();

  if (!await snapshot.save(patch)) {
    const latest = await read();
    if (latest && statusChanged && latest.order.status === status
      && (!adminUpdate?.paymentStatus || latest.order.paymentStatus === adminUpdate.paymentStatus)) {
      return { order: latest.order, statusChanged: false };
    }
    throw new Error('Could not save the order update. A concurrent update or database error prevented the write.');
  }
  const updatedOrder = { ...order, ...patch };
  if (shouldSend) {
    const result = await send(updatedOrder, { email: !delivery.emailSent, whatsapp: !delivery.whatsappSent });
    const latest = await read();
    const latestDelivery = latest?.order.notificationStatus?.statusUpdate;
    if (latest && latestDelivery?.status === status && latestDelivery.retryAfter === delivery.retryAfter) {
      const notificationStatus = {
        ...latest.order.notificationStatus,
        statusUpdate: {
          ...latestDelivery,
          emailSent: delivery.emailSent || result.customerEmail === 'sent',
          whatsappSent: delivery.whatsappSent || result.whatsapp === 'sent',
        },
      };
      if (await latest.save({ notificationStatus })) updatedOrder.notificationStatus = notificationStatus;
    }
  }
  return { order: updatedOrder, statusChanged };
}
