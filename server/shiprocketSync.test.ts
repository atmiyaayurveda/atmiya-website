import assert from 'node:assert/strict';
import test from 'node:test';
import type { OrderRecord } from '../src/types.ts';
import { applyShipmentUpdate, fetchOrderShipment, hasPendingShipmentNotification, readShiprocketWebhook } from './shiprocketSync.ts';

function mockStore() {
  let order = {
    reference: 'AT-TEST',
    status: 'Dispatched',
    notificationStatus: { businessEmail: 'sent', customerEmail: 'sent', whatsapp: 'sent' },
    customer: { email: 'test@example.invalid', phone: '9999999999' },
    shiprocket: { orderId: 123, awbCode: '12345' },
  } as OrderRecord;
  const read = async () => {
    const snapshot = order;
    return {
      order: snapshot,
      save(patch: Partial<OrderRecord>) {
        if (order !== snapshot) return false;
        order = { ...order, ...structuredClone(patch) };
        return true;
      },
    };
  };
  return { read };
}

test('a courier status is persisted before sending, and duplicate or older events do not resend', async () => {
  const { read } = mockStore();
  const tracking = readShiprocketWebhook({ current_status: 'OUT FOR DELIVERY', awb: '12345' });
  let sends = 0;
  const send = async () => {
    sends += 1;
    assert.equal((await read()).order.status, 'Out for Delivery');
    return { customerEmail: 'sent', whatsapp: 'sent' };
  };
  assert.equal((await applyShipmentUpdate(read, tracking, send))?.statusChanged, true);
  assert.equal((await applyShipmentUpdate(read, tracking, send))?.statusChanged, false);
  assert.equal((await applyShipmentUpdate(read, { currentStatus: 'IN TRANSIT' }, send))?.statusChanged, false);
  assert.equal(sends, 1);
});

test('a terminal status retries only the channel that failed', async () => {
  const { read } = mockStore();
  await applyShipmentUpdate(read, { currentStatus: 'Delivered' }, async () => ({
    customerEmail: 'sent', whatsapp: 'not_configured',
  }));
  const snapshot = await read();
  const notificationStatus = snapshot.order.notificationStatus;
  snapshot.save({
    notificationStatus: { ...notificationStatus, statusUpdate: { ...notificationStatus.statusUpdate!, retryAfter: 0 } },
  });
  await applyShipmentUpdate(read, null, async (order, channels) => {
    assert.equal(order.status, 'Delivered');
    assert.deepEqual(channels, { email: false, whatsapp: true });
    return { customerEmail: 'not_configured', whatsapp: 'sent' };
  });
  const result = (await read()).order.notificationStatus.statusUpdate;
  assert.equal(result?.emailSent, true);
  assert.equal(result?.whatsappSent, true);
});

test('concurrent Shiprocket events claim a status update only once', async () => {
  const { read } = mockStore();
  let sends = 0;
  const send = async () => {
    sends += 1;
    return { customerEmail: 'sent', whatsapp: 'sent' };
  };
  const event = { currentStatus: 'Delivered' };
  await Promise.allSettled([applyShipmentUpdate(read, event, send), applyShipmentUpdate(read, event, send)]);
  assert.equal(sends, 1);
});

test('a delivery attempt does not mark the order delivered', async () => {
  const { read } = mockStore();
  const result = await applyShipmentUpdate(read, { currentStatus: 'Delivery Attempted' },
    async () => assert.fail('Delivery attempt should not send a delivered notification'));
  assert.equal(result?.order.status, 'Dispatched');
});

test('tracking by order reference reads Shiprocket array responses', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json([{
    tracking_data: {
      shipment_track: [{ current_status: 'Picked Up', awb_code: '12345', shipment_id: 42, order_id: 123 }],
    },
  }]));
  const tracking = await fetchOrderShipment({ reference: 'AT-TEST' } as OrderRecord, {
    email: '', password: '', token: 'mock-token',
  });
  assert.equal(tracking?.currentStatus, 'Picked Up');
  assert.equal(tracking?.shipmentId, 42);
  assert.equal(tracking?.shiprocketOrderId, 123);
});

test('an admin change sends a status notification and a matching courier status does not resend it', async () => {
  const { read } = mockStore();
  let sends = 0;
  const send = async (order: OrderRecord) => {
    sends += 1;
    assert.equal(order.status, 'Out for Delivery');
    return { customerEmail: 'sent', whatsapp: 'sent' };
  };
  await applyShipmentUpdate(read, null, send, { adminUpdate: { status: 'Out for Delivery' } });
  await applyShipmentUpdate(read, { currentStatus: 'OUT FOR DELIVERY' }, send);
  await applyShipmentUpdate(read, null, send, { adminUpdate: { status: 'Out for Delivery' } });
  assert.equal(sends, 1);
});

test('a manual change to an order without a shipment can retry without creating shipment data', async () => {
  const { read } = mockStore();
  (await read()).save({ shiprocket: undefined });
  await applyShipmentUpdate(read, null, async () => ({ customerEmail: 'sent', whatsapp: 'not_configured' }),
    { adminUpdate: { status: 'Delivered' } });
  const snapshot = await read();
  assert.equal(snapshot.order.shiprocket, undefined);
  const notificationStatus = snapshot.order.notificationStatus;
  snapshot.save({
    notificationStatus: { ...notificationStatus, statusUpdate: { ...notificationStatus.statusUpdate!, retryAfter: 0 } },
  });
  assert.equal(hasPendingShipmentNotification((await read()).order), true);
});

test('pending channel results stored on older shipments are still retried', async () => {
  const { read } = mockStore();
  const snapshot = await read();
  snapshot.save({ shiprocket: {
    ...snapshot.order.shiprocket,
    statusNotification: { status: 'Dispatched', emailSent: true, whatsappSent: false, retryAfter: 0 },
  } });
  await applyShipmentUpdate(read, null, async (_order, channels) => {
    assert.deepEqual(channels, { email: false, whatsapp: true });
    return { customerEmail: 'not_configured', whatsapp: 'sent' };
  });
  assert.equal((await read()).order.notificationStatus.statusUpdate?.whatsappSent, true);
});
