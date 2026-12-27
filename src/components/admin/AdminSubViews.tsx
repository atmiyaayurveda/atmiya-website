import React, { useMemo } from 'react';
import { ArrowRight, ExternalLink, Image as ImageIcon, RefreshCw, Truck } from 'lucide-react';
import type { ConsultationEnquiry, OrderRecord, Product, StoreSettings } from '../../types.ts';
import { TextileMetricCard } from './TextileMetricCard.tsx';

const formatInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const AdminFulfilmentView: React.FC<{
  orders: OrderRecord[];
  onSyncShiprocket: () => void;
  syncingShiprocket: boolean;
  onOpenOrderModal: (order: OrderRecord) => void;
  onLaunchShiprocket: (order: OrderRecord) => void;
  onGoToOrders: () => void;
}> = ({
  orders,
  onSyncShiprocket,
  syncingShiprocket,
  onOpenOrderModal,
  onLaunchShiprocket,
  onGoToOrders,
}) => {
  const now = Date.now();
  const activeOrders = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed');
  const pendingQueue = activeOrders.filter(
    (o) => o.status === 'Pending Payment' || o.status === 'Confirmed' || o.status === 'Preparing'
  );
  const inTransit = activeOrders.filter(
    (o) => o.status === 'Dispatched' || o.status === 'In Transit' || o.status === 'Out for Delivery'
  );
  const delivered = activeOrders.filter((o) => o.status === 'Delivered');
  const delayed = pendingQueue.filter(
    (o) => now - new Date(o.createdAt).getTime() > 48 * 60 * 60 * 1000
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <TextileMetricCard
          title="Pending Dispatch"
          value={String(pendingQueue.length)}
          description="Confirmed or preparing orders"
          bgColor="#D7A52D"
          motif="parcel"
        />
        <TextileMetricCard
          title="In Transit"
          value={String(inTransit.length)}
          description="Dispatched & Shiprocket tracked"
          bgColor="#394C9A"
          motif="transit"
        />
        <TextileMetricCard
          title="Delivered"
          value={String(delivered.length)}
          description="Completed deliveries"
          bgColor="#658568"
          motif="lotus"
        />
        <TextileMetricCard
          title="Delayed (>48h)"
          value={String(delayed.length)}
          description="Orders waiting over 48 hours"
          bgColor="#C85E4E"
          motif="pulse"
        />
      </div>

      <div className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
              Fulfilment &amp; Courier Queue
            </h2>
            <p className="text-xs text-[#6E657A]">
              Manage Shiprocket dispatches, AWB tracking, and pending packages
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncingShiprocket}
              onClick={onSyncShiprocket}
              className="px-4 py-2 rounded-xl bg-[#20182E] text-[#FFFCF7] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingShiprocket ? 'animate-spin' : ''}`} />
              Sync Shiprocket
            </button>
            <button
              type="button"
              onClick={onGoToOrders}
              className="px-4 py-2 rounded-xl border border-[#DED5C4] bg-[#F8F3EA] text-[#20182E] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              All Orders
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-[#EAE1D2] text-[11px] font-mono-admin uppercase tracking-wider text-[#786E84]">
                <th className="py-2.5 pr-3">Reference</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Payment</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Courier</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DA] text-xs sm:text-sm">
              {activeOrders.slice(0, 25).map((o) => {
                const isDelayed =
                  (o.status === 'Confirmed' || o.status === 'Preparing' || o.status === 'Pending Payment') &&
                  now - new Date(o.createdAt).getTime() > 48 * 60 * 60 * 1000;
                return (
                  <tr
                    key={o.id}
                    className={isDelayed ? 'bg-[#FDF0F0]' : 'hover:bg-[#F8F3EA]'}
                  >
                    <td className="py-3 pr-3 font-mono-admin font-semibold text-[#20182E]">
                      {o.reference}
                      <span className="block text-[11px] font-normal text-[#786E84]">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[#20182E]">
                      {o.customer.fullName}
                      <span className="block text-[11px] text-[#786E84]">
                        {o.customer.city}, {o.customer.pinCode}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono-admin text-[#544B61]">
                      {o.paymentMethod.toUpperCase()} · {formatInr(o.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          isDelayed
                            ? 'bg-[#C85E4E]/15 text-[#A43B2C]'
                            : o.status === 'Delivered'
                            ? 'bg-[#658568]/15 text-[#3B573E]'
                            : 'bg-[#394C9A]/12 text-[#394C9A]'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#544B61]">
                      {o.shiprocket?.awbCode
                        ? `AWB ${o.shiprocket.awbCode}`
                        : o.shiprocket?.orderId
                        ? `SR #${o.shiprocket.orderId}`
                        : 'Not launched'}
                    </td>
                    <td className="py-3 pl-3 text-right space-x-2">
                      {!o.shiprocket?.orderId && (
                        <button
                          type="button"
                          onClick={() => onLaunchShiprocket(o)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#20182E] text-[#FFFCF7] text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Launch
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenOrderModal(o)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DED5C4] bg-[#FFFCF7] text-[#20182E] text-xs font-medium"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const AdminGalleryView: React.FC<{
  products: Product[];
  onEditProduct: (product: Product) => void;
}> = ({ products, onEditProduct }) => {
  const brandAssets = [
    { title: 'Hero — Rooted in Tradition', src: '/assets/atmiya/hero-rooted-in-tradition.webp' },
    { title: 'Founders Portrait', src: '/assets/atmiya/atmiya-founders.webp' },
    { title: 'Nadi Pariksha & Marma Therapy', src: '/assets/atmiya/pulse-reading-marma.webp' },
    { title: 'Treatments & Contact Backdrop', src: '/assets/atmiya/treatments-get-in-touch.webp' },
  ];

  const withPhotos = products.filter((p) => Boolean(p.imageUrl));
  const missingPhotos = products.filter((p) => !p.imageUrl);

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
              Product Packaging Gallery ({withPhotos.length}/{products.length} photographed)
            </h2>
            <p className="text-xs text-[#6E657A]">
              Click any formulation card to upload or update official product photos in Firestore
            </p>
          </div>
          {missingPhotos.length > 0 && (
            <span className="px-3 py-1 rounded-full bg-[#D7A52D]/18 text-[#7E5D0D] text-xs font-semibold">
              {missingPhotos.length} awaiting photo
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onEditProduct(p)}
              className="text-left rounded-2xl bg-[#F8F3EA] border border-[#E6DEC9] hover:border-[#20182E]/40 overflow-hidden transition-all hover:-translate-y-0.5"
            >
              <div className="aspect-[4/3] bg-[#FFFCF7] border-b border-[#E6DEC9] flex items-center justify-center overflow-hidden">
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[#8E8499]">
                    <ImageIcon className="w-6 h-6" />
                    <span className="text-[11px] font-medium">Upload photo</span>
                  </div>
                )}
              </div>
              <div className="p-3.5 space-y-0.5">
                <p className="text-sm font-semibold text-[#20182E] truncate">{p.name}</p>
                <p className="text-xs text-[#6E657A] truncate">
                  {p.category} · {p.galleryUrls.length} gallery image{p.galleryUrls.length === 1 ? '' : 's'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
              Clinic &amp; Brand Editorial Photography
            </h2>
            <p className="text-xs text-[#6E657A]">Official Atmiya Ayurveda media assets</p>
          </div>
          <a
            href="/about"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#394C9A] inline-flex items-center gap-1 hover:underline"
          >
            Preview live
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {brandAssets.map((a) => (
            <div
              key={a.src}
              className="rounded-2xl bg-[#F8F3EA] border border-[#E6DEC9] overflow-hidden"
            >
              <img src={a.src} alt={a.title} className="w-full h-36 object-cover" />
              <p className="p-3 text-xs font-semibold text-[#20182E]">{a.title}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminAnalyticsView: React.FC<{
  orders: OrderRecord[];
  products: Product[];
  enquiries: ConsultationEnquiry[];
  settings: StoreSettings | null;
}> = ({ orders, products, enquiries, settings }) => {
  const analytics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed');
    const cashfreeOrders = valid.filter((o) => o.paymentMethod === 'cashfree');
    const codOrders = valid.filter((o) => o.paymentMethod === 'cod');
    const cashfreeRev = cashfreeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const codRev = codOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalRev = cashfreeRev + codRev;

    const inPersonConsults = enquiries.filter((e) => e.mode === 'in-person');
    const videoConsults = enquiries.filter((e) => e.mode === 'online');
    const paidConsults = enquiries.filter((e) => e.paymentStatus === 'paid');

    const catMap = new Map<string, { qty: number; rev: number }>();
    const prodCatById = new Map(products.map((p) => [p.id, p.category]));
    for (const o of valid) {
      for (const item of o.items) {
        const cat = prodCatById.get(item.productId) || 'Daily Wellness';
        const cur = catMap.get(cat) || { qty: 0, rev: 0 };
        cur.qty += item.quantity || 1;
        cur.rev += item.lineTotal || 0;
        catMap.set(cat, cur);
      }
    }
    const categories = Array.from(catMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.rev - a.rev);

    return {
      totalRev,
      cashfreeCount: cashfreeOrders.length,
      cashfreeRev,
      codCount: codOrders.length,
      codRev,
      inPersonCount: inPersonConsults.length,
      videoCount: videoConsults.length,
      paidConsultsCount: paidConsults.length,
      categories,
    };
  }, [orders, products, enquiries]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <TextileMetricCard
          title="Lifetime Confirmed Revenue"
          value={formatInr(analytics.totalRev)}
          description="All non-cancelled store orders"
          bgColor="#394C9A"
          motif="lotus"
        />
        <TextileMetricCard
          title="Cashfree Prepaid"
          value={String(analytics.cashfreeCount)}
          description={formatInr(analytics.cashfreeRev)}
          bgColor="#658568"
          motif="scale"
        />
        <TextileMetricCard
          title="Cash on Delivery"
          value={String(analytics.codCount)}
          description={formatInr(analytics.codRev)}
          bgColor="#A87B53"
          motif="parcel"
        />
        <TextileMetricCard
          title="Paid Consultations"
          value={String(analytics.paidConsultsCount)}
          description={`${analytics.inPersonCount} in-person · ${analytics.videoCount} video`}
          bgColor="#86517E"
          motif="pulse"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 space-y-4">
          <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
            Category Revenue Breakdown
          </h2>
          {analytics.categories.length === 0 ? (
            <p className="text-sm text-[#6E657A]">No confirmed product sales recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {analytics.categories.map((cat) => {
                const pct =
                  analytics.totalRev > 0
                    ? Math.max(4, Math.round((cat.rev / analytics.totalRev) * 100))
                    : 0;
                return (
                  <div key={cat.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-[#20182E]">
                      <span>
                        {cat.name} ({cat.qty} units)
                      </span>
                      <span className="font-mono-admin">{formatInr(cat.rev)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EAE1D2] overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, backgroundColor: '#394C9A' }}
                        className="h-full rounded-full"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 space-y-4">
          <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
            Channel &amp; Clinic Split
          </h2>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between p-3 rounded-xl bg-[#F8F3EA] border border-[#E6DEC9]">
              <span className="text-[#544B61]">Storefront Catalogue Visibility</span>
              <strong className="text-[#20182E]">
                {settings?.showProductsOnWebsite !== false ? 'Live on Website' : 'Coming Soon Mode'}
              </strong>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#F8F3EA] border border-[#E6DEC9]">
              <span className="text-[#544B61]">In-Person Mumbai Consultations</span>
              <strong className="font-mono-admin text-[#20182E]">{analytics.inPersonCount}</strong>
            </div>
            <div className="flex justify-between p-3 rounded-xl bg-[#F8F3EA] border border-[#E6DEC9]">
              <span className="text-[#544B61]">Online Video Consultations</span>
              <strong className="font-mono-admin text-[#20182E]">{analytics.videoCount}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
