import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CreditCard,
  Package,
  Truck,
} from 'lucide-react';
import type {
  ConsultationEnquiry,
  OrderRecord,
  Product,
  StoreSettings,
} from '../../types.ts';
import { TextileMetricCard } from './TextileMetricCard.tsx';

export type AdminDateRangeKey = 'today' | '7d' | '30d' | '90d' | '1y';

interface AdminOverviewProps {
  orders: OrderRecord[];
  products: Product[];
  enquiries: ConsultationEnquiry[];
  settings: StoreSettings | null;
  customersCount: number;
  dateRange: AdminDateRangeKey;
  searchQuery: string;
  canViewOrders: boolean;
  onNavigateTab: (
    tab:
      | 'overview'
      | 'products'
      | 'orders'
      | 'fulfilment'
      | 'customers'
      | 'consultations'
      | 'enquiries'
      | 'settings'
  ) => void;
  onInspectProduct?: (product: Product) => void;
}

type FulfilmentFilter = 'all' | 'online' | 'cashfree' | 'cod';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function calcDelta(curr: number, prev: number): { label: string; positive: boolean } | undefined {
  if (curr === 0 && prev === 0) return undefined;
  if (prev <= 0) return curr > 0 ? { label: '+100%', positive: true } : undefined;
  const pct = ((curr - prev) / prev) * 100;
  const rounded = Number(pct.toFixed(1));
  return {
    label: `${rounded >= 0 ? '+' : ''}${rounded}%`,
    positive: rounded >= 0,
  };
}

function formatHours(avgHours: number): string {
  if (!Number.isFinite(avgHours) || avgHours <= 0) return '—';
  if (avgHours < 24) return `${avgHours.toFixed(1)}h`;
  return `${(avgHours / 24).toFixed(1)}d`;
}

export const AdminOverview: React.FC<AdminOverviewProps> = ({
  orders,
  products,
  enquiries,
  settings,
  customersCount,
  dateRange,
  searchQuery,
  canViewOrders,
  onNavigateTab,
  onInspectProduct,
}) => {
  const [fulfilmentFilter, setFulfilmentFilter] = useState<FulfilmentFilter>('all');
  const [barsReady, setBarsReady] = useState(false);
  const [completedTaskIds, setCompletedTaskIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem('atmiya_admin_completed_tasks');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setBarsReady(true));
    return () => window.cancelAnimationFrame(id);
  }, [dateRange, fulfilmentFilter]);

  const toggleTask = (id: string) => {
    setCompletedTaskIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem('atmiya_admin_completed_tasks', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const rangeDays =
    dateRange === 'today'
      ? 1
      : dateRange === '7d'
      ? 7
      : dateRange === '30d'
      ? 30
      : dateRange === '90d'
      ? 90
      : 365;

  const rangeTitleSuffix =
    dateRange === 'today'
      ? 'Today'
      : dateRange === '7d'
      ? 'Last 7 days'
      : dateRange === '30d'
      ? 'Last 30 days'
      : dateRange === '90d'
      ? 'This quarter'
      : 'This year';

  const metrics = useMemo(() => {
    const now = Date.now();
    const cutoff =
      dateRange === 'today'
        ? new Date(new Date().setHours(0, 0, 0, 0)).getTime()
        : now - rangeDays * 24 * 60 * 60 * 1000;
    const prevCutoff = cutoff - rangeDays * 24 * 60 * 60 * 1000;

    const validOrders = orders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed'
    );
    const currOrders = validOrders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
    const prevOrders = validOrders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= prevCutoff && t < cutoff;
    });

    const currRevenue = currOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const prevRevenue = prevOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);

    const currAov = currOrders.length > 0 ? currRevenue / currOrders.length : 0;
    const prevAov = prevOrders.length > 0 ? prevRevenue / prevOrders.length : 0;

    const currBookings = enquiries.filter(
      (e) => e.status !== 'Cancelled' && e.status !== 'Payment Failed' && new Date(e.createdAt).getTime() >= cutoff
    );
    const prevBookings = enquiries.filter((e) => {
      const t = new Date(e.createdAt).getTime();
      return e.status !== 'Cancelled' && e.status !== 'Payment Failed' && t >= prevCutoff && t < cutoff;
    });

    const pendingFulfilment = orders.filter(
      (o) =>
        o.status === 'Pending Payment' ||
        o.status === 'Confirmed' ||
        o.status === 'Preparing'
    );
    const pendingShare =
      orders.length > 0 ? Math.round((pendingFulfilment.length / orders.length) * 100) : 0;

    // Returning customers computed from real email frequency across orders & consultations
    const emailVisits = new Map<string, number>();
    for (const o of validOrders) {
      const em = o.customer.email?.trim().toLowerCase();
      if (em) emailVisits.set(em, (emailVisits.get(em) || 0) + 1);
    }
    for (const enq of enquiries) {
      const em = enq.email?.trim().toLowerCase();
      if (em) emailVisits.set(em, (emailVisits.get(em) || 0) + 1);
    }
    const uniqueKnown = Math.max(emailVisits.size, customersCount, 1);
    const repeatCount = Array.from(emailVisits.values()).filter((v) => v > 1).length;
    const returningRate = emailVisits.size > 0 ? Number(((repeatCount / uniqueKnown) * 100).toFixed(1)) : 0;

    return {
      currRevenue,
      revenueDelta: calcDelta(currRevenue, prevRevenue),
      currOrdersCount: currOrders.length,
      ordersDelta: calcDelta(currOrders.length, prevOrders.length),
      currBookingsCount: currBookings.length,
      bookingsDelta: calcDelta(currBookings.length, prevBookings.length),
      pendingFulfilmentCount: pendingFulfilment.length,
      pendingShare,
      returningRate,
      repeatCount,
      currAov,
      aovDelta: calcDelta(currAov, prevAov),
    };
  }, [orders, enquiries, customersCount, dateRange, rangeDays]);

  const fulfilmentRows = useMemo(() => {
    const now = Date.now();
    const q = searchQuery.trim().toLowerCase();

    const groups: Array<{
      id: string;
      channel: string;
      filterMatch: FulfilmentFilter;
      items: OrderRecord[];
    }> = [
      {
        id: 'online-all',
        channel: 'Online Store (All)',
        filterMatch: 'online',
        items: orders,
      },
      {
        id: 'cashfree',
        channel: 'Cashfree Prepaid',
        filterMatch: 'cashfree',
        items: orders.filter((o) => o.paymentMethod === 'cashfree'),
      },
      {
        id: 'cod',
        channel: 'Cash on Delivery (COD)',
        filterMatch: 'cod',
        items: orders.filter((o) => o.paymentMethod === 'cod'),
      },
      {
        id: 'shiprocket',
        channel: 'Shiprocket Courier',
        filterMatch: 'online',
        items: orders.filter((o) => Boolean(o.shiprocket?.orderId)),
      },
    ];

    return groups
      .filter((g) => {
        if (fulfilmentFilter !== 'all' && g.filterMatch !== fulfilmentFilter) return false;
        if (q && !g.channel.toLowerCase().includes(q)) return false;
        return true;
      })
      .map((g) => {
        const activeList = g.items.filter((o) => o.status !== 'Cancelled');
        const pending = activeList.filter(
          (o) =>
            o.status === 'Pending Payment' ||
            o.status === 'Confirmed' ||
            o.status === 'Preparing'
        );
        const dispatchedOrDelivered = activeList.filter(
          (o) =>
            o.status === 'Dispatched' ||
            o.status === 'In Transit' ||
            o.status === 'Out for Delivery' ||
            o.status === 'Delivered'
        );
        const delayed = pending.filter(
          (o) => now - new Date(o.createdAt).getTime() > 48 * 60 * 60 * 1000
        );

        const durationsHrs = dispatchedOrDelivered
          .map((o) => {
            const diff = new Date(o.updatedAt).getTime() - new Date(o.createdAt).getTime();
            return diff > 0 ? diff / (1000 * 60 * 60) : 0;
          })
          .filter((h) => h > 0);
        const avgHrs =
          durationsHrs.length > 0
            ? durationsHrs.reduce((a, b) => a + b, 0) / durationsHrs.length
            : 0;

        const onTimeRate =
          activeList.length > 0
            ? Math.round(
                ((activeList.length - delayed.length) / activeList.length) * 100
              )
            : 100;

        const hasDelay = delayed.length > 0;
        const dispatchStatus =
          activeList.length === 0
            ? 'No orders'
            : hasDelay
            ? `${delayed.length} Delayed (>48h)`
            : pending.length > 0
            ? 'In Queue'
            : 'On Track';

        return {
          ...g,
          total: activeList.length,
          pendingCount: pending.length,
          delayedCount: delayed.length,
          avgHrs,
          onTimeRate,
          dispatchStatus,
          hasDelay,
        };
      });
  }, [orders, fulfilmentFilter, searchQuery]);

  const bestsellingProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const stats = new Map<string, { qty: number; revenue: number }>();

    for (const o of orders) {
      if (o.status === 'Cancelled' || o.status === 'Payment Failed') continue;
      for (const item of o.items) {
        const curr = stats.get(item.productId) || { qty: 0, revenue: 0 };
        curr.qty += item.quantity || 1;
        curr.revenue += item.lineTotal || 0;
        stats.set(item.productId, curr);
      }
    }

    const enriched = products
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.packSize.toLowerCase().includes(q)
        );
      })
      .map((p) => {
        const st = stats.get(p.id) || { qty: 0, revenue: 0 };
        return {
          product: p,
          qty: st.qty,
          revenue: st.revenue,
        };
      })
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue || a.product.name.localeCompare(b.product.name));

    const top = enriched.slice(0, 6);
    const maxQty = Math.max(...top.map((t) => t.qty), 1);
    return { items: top, maxQty };
  }, [products, orders, searchQuery]);

  const adminTasks = useMemo(() => {
    const tasks: Array<{
      id: string;
      title: string;
      detail: string;
      actionLabel: string;
      tab: 'products' | 'orders' | 'consultations' | 'settings';
      priority: 'high' | 'normal';
      icon: React.ReactNode;
    }> = [];

    const lowStock = products.filter((p) => !p.inStock || p.stockCount <= 5);
    if (lowStock.length > 0) {
      tasks.push({
        id: 'task-low-stock',
        title: `${lowStock.length} formulation${lowStock.length > 1 ? 's' : ''} low or out of stock`,
        detail: `${lowStock
          .slice(0, 2)
          .map((p) => `${p.name} (${p.stockCount})`)
          .join(', ')}${lowStock.length > 2 ? ` +${lowStock.length - 2} more` : ''}`,
        actionLabel: 'Review stock',
        tab: 'products',
        priority: 'high',
        icon: <Package className="w-4 h-4 text-[#C85E4E]" />,
      });
    }

    const pendingOrders = orders.filter(
      (o) => o.status === 'Confirmed' || o.status === 'Preparing'
    );
    if (pendingOrders.length > 0) {
      tasks.push({
        id: 'task-pending-orders',
        title: `${pendingOrders.length} order${pendingOrders.length > 1 ? 's' : ''} awaiting dispatch`,
        detail: 'Confirm packaging and launch Shiprocket shipments.',
        actionLabel: 'Open orders',
        tab: 'orders',
        priority: 'high',
        icon: <Truck className="w-4 h-4 text-[#394C9A]" />,
      });
    }

    const pendingConsults = enquiries.filter(
      (e) => e.status.includes('Pending') || e.status === 'Confirmed (Slot Booked)'
    );
    if (pendingConsults.length > 0) {
      tasks.push({
        id: 'task-consults',
        title: `${pendingConsults.length} consultation${pendingConsults.length > 1 ? 's' : ''} scheduled or pending`,
        detail: 'Review patient requests, video links, and clinic slots.',
        actionLabel: 'View consults',
        tab: 'consultations',
        priority: 'normal',
        icon: <Calendar className="w-4 h-4 text-[#658568]" />,
      });
    }

    const pendingPayments = orders.filter((o) => o.status === 'Pending Payment');
    if (pendingPayments.length > 0) {
      tasks.push({
        id: 'task-pending-payments',
        title: `${pendingPayments.length} pending payment order${pendingPayments.length > 1 ? 's' : ''}`,
        detail: 'Verify Cashfree settlement or follow up on incomplete checkouts.',
        actionLabel: 'Check payments',
        tab: 'orders',
        priority: 'normal',
        icon: <CreditCard className="w-4 h-4 text-[#A87B53]" />,
      });
    }

    if (
      settings &&
      (settings.clinicAddress.includes('[ADD') || settings.clinicHours.includes('[ADD'))
    ) {
      tasks.push({
        id: 'task-clinic-details',
        title: 'Confirm clinic street addresses & hours',
        detail: 'Update Andheri West & Malad West details in Settings for SEO & patients.',
        actionLabel: 'Open settings',
        tab: 'settings',
        priority: 'normal',
        icon: <AlertTriangle className="w-4 h-4 text-[#D7A52D]" />,
      });
    }

    if (tasks.length === 0) {
      tasks.push({
        id: 'task-all-clear',
        title: 'Store & clinic operations up to date',
        detail: 'All inventory levels, dispatches, and consultation queues look steady.',
        actionLabel: 'View orders',
        tab: 'orders',
        priority: 'normal',
        icon: <Check className="w-4 h-4 text-[#658568]" />,
      });
    }

    return tasks;
  }, [products, orders, enquiries, settings]);

  return (
    <div className="space-y-6">
      {/* SECTION 04 — ASYMMETRIC COLOURFUL WOVEN BENTO METRIC GRID */}
      <section aria-label="Key store and clinic metrics" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <h2 className="font-display-admin text-base sm:text-lg font-bold text-[#20182E]">
            This week &amp; period at a glance
          </h2>
          <p className="text-[11px] font-mono-admin uppercase tracking-[0.12em] text-[#6E657A]">
            LIVE DATABASE · {rangeTitleSuffix}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* CARD 1 (Wide 2-col): Total Revenue — Royal Indigo #394C9A */}
          <TextileMetricCard
            title="Total Revenue"
            value={canViewOrders ? formatInr(metrics.currRevenue) : '₹0'}
            deltaLabel={canViewOrders ? metrics.revenueDelta?.label : undefined}
            deltaPositive={metrics.revenueDelta?.positive ?? true}
            description={`Confirmed order volume across ${rangeTitleSuffix.toLowerCase()}`}
            bgColor="#394C9A"
            motif="lotus"
            animationKey={dateRange}
            className="sm:col-span-2 lg:col-span-2"
            onClick={() => onNavigateTab('orders')}
          />

          {/* CARD 2: Total Orders — Golden Yellow #D7A52D */}
          <TextileMetricCard
            title="Total Orders"
            value={canViewOrders ? metrics.currOrdersCount.toLocaleString('en-IN') : '0'}
            deltaLabel={canViewOrders ? metrics.ordersDelta?.label : undefined}
            deltaPositive={metrics.ordersDelta?.positive ?? true}
            description="Online & COD orders placed"
            bgColor="#D7A52D"
            motif="parcel"
            animationKey={dateRange}
            onClick={() => onNavigateTab('orders')}
          />

          {/* CARD 3: Consultation Bookings — Terracotta #C85E4E */}
          <TextileMetricCard
            title="Consultation Bookings"
            value={metrics.currBookingsCount.toLocaleString('en-IN')}
            deltaLabel={metrics.bookingsDelta?.label}
            deltaPositive={metrics.bookingsDelta?.positive ?? true}
            description="In-person Mumbai & online video"
            bgColor="#C85E4E"
            motif="pulse"
            animationKey={dateRange}
            onClick={() => onNavigateTab('consultations')}
          />

          {/* CARD 4: Pending Fulfilment — Sage Green #658568 */}
          <TextileMetricCard
            title="Pending Fulfilment"
            value={canViewOrders ? metrics.pendingFulfilmentCount.toLocaleString('en-IN') : '0'}
            deltaLabel={canViewOrders ? `${metrics.pendingShare}%` : undefined}
            deltaPositive={metrics.pendingFulfilmentCount === 0}
            description="Orders queued for packing & courier"
            bgColor="#658568"
            motif="transit"
            animationKey={dateRange}
            onClick={() => onNavigateTab('fulfilment')}
          />

          {/* CARD 5: Returning Customers — Mulberry Purple #86517E */}
          <TextileMetricCard
            title="Returning Customers"
            value={`${metrics.returningRate}%`}
            deltaLabel={`${metrics.repeatCount} repeat`}
            deltaPositive={true}
            description="Repeat patients & apothecary buyers"
            bgColor="#86517E"
            motif="knot"
            animationKey={dateRange}
            onClick={() => onNavigateTab('customers')}
          />

          {/* CARD 6 (Wide 2-col): Average Order Value — Muted Bronze #A87B53 */}
          <TextileMetricCard
            title="Average Order Value"
            value={canViewOrders ? formatInr(metrics.currAov) : '₹0'}
            deltaLabel={canViewOrders ? metrics.aovDelta?.label : undefined}
            deltaPositive={metrics.aovDelta?.positive ?? true}
            description="Average formulation basket size in INR"
            bgColor="#A87B53"
            motif="scale"
            animationKey={dateRange}
            className="sm:col-span-2 lg:col-span-2"
            onClick={() => onNavigateTab('orders')}
          />
        </div>
      </section>

      {/* LOWER ASYMMETRIC LAYOUT: Left (8 cols) Fulfilment + Bestsellers | Right (4 cols) Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* SECTION 07 — SHIPPING & FULFILMENT TABLE */}
          <section className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 shadow-[0_10px_28px_-20px_rgba(32,24,46,0.18)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
                  Shipping by channel
                </h2>
                <p className="text-xs text-[#6E657A]">
                  Real-time dispatch queue, processing speed, and delayed-order alerts
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('fulfilment')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#394C9A] hover:underline"
              >
                Open fulfilment
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'All channels'],
                  ['online', 'Online Store'],
                  ['cashfree', 'Cashfree Prepaid'],
                  ['cod', 'COD'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFulfilmentFilter(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    fulfilmentFilter === key
                      ? 'bg-[#20182E] text-[#FFFCF7]'
                      : 'bg-[#F5EFE5] text-[#544B61] hover:bg-[#EAE1D2]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-[#EAE1D2] text-[11px] font-mono-admin uppercase tracking-wider text-[#786E84]">
                    <th className="py-2.5 pr-3 font-medium">Channel</th>
                    <th className="py-2.5 px-3 font-medium text-right">Pending</th>
                    <th className="py-2.5 px-3 font-medium text-right">Avg Time</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right">On-Time Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E8DA] text-sm">
                  {fulfilmentRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onNavigateTab('orders')}
                      className={`cursor-pointer transition-colors ${
                        row.hasDelay
                          ? 'bg-[#FDF0F0] hover:bg-[#FAE4E4]'
                          : 'hover:bg-[#F8F3EA]'
                      }`}
                    >
                      <td className="py-3 pr-3 font-semibold text-[#20182E]">
                        {row.channel}
                        <span className="block text-[11px] font-normal text-[#786E84]">
                          {row.total} total orders
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-admin font-semibold text-[#20182E]">
                        {row.pendingCount}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-admin text-[#544B61]">
                        {formatHours(row.avgHrs)}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            row.hasDelay
                              ? 'bg-[#C85E4E]/15 text-[#A43B2C]'
                              : row.pendingCount > 0
                              ? 'bg-[#D7A52D]/20 text-[#7E5D0D]'
                              : 'bg-[#658568]/15 text-[#3B573E]'
                          }`}
                        >
                          {row.dispatchStatus}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-2.5 justify-end w-32">
                          <div className="flex-1 h-1.5 rounded-full bg-[#EAE1D2] overflow-hidden">
                            <div
                              style={{
                                width: barsReady ? `${row.onTimeRate}%` : '0%',
                                backgroundColor: row.hasDelay ? '#C85E4E' : '#658568',
                              }}
                              className="h-full rounded-full transition-all duration-700 ease-out"
                            />
                          </div>
                          <span className="font-mono-admin text-xs font-semibold text-[#20182E] w-9 text-right">
                            {row.onTimeRate}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* SECTION 09 — BESTSELLING PRODUCTS */}
          <section className="bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 shadow-[0_10px_28px_-20px_rgba(32,24,46,0.18)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
                  Bestselling formulations
                </h2>
                <p className="text-xs text-[#6E657A]">
                  Actual Atmiya Ayurveda catalogue performance, inventory &amp; revenue
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('products')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#394C9A] hover:underline"
              >
                All products ({products.length})
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {bestsellingProducts.items.map(({ product, qty, revenue }) => {
                const barPct =
                  qty > 0
                    ? Math.max(12, Math.round((qty / bestsellingProducts.maxQty) * 100))
                    : 6;
                return (
                  <div
                    key={product.id}
                    onClick={() =>
                      onInspectProduct ? onInspectProduct(product) : onNavigateTab('products')
                    }
                    className="group cursor-pointer rounded-2xl bg-[#F8F3EA] border border-[#E8E0D1] hover:border-[#20182E]/35 p-3.5 flex flex-col justify-between gap-3 transition-all hover:-translate-y-0.5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#FFFCF7] border border-[#E6DEC9] shrink-0 flex items-center justify-center">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="text-center px-1">
                            <span className="block text-[9px] font-bold uppercase tracking-wider text-[#86517E]">
                              Atmiya
                            </span>
                            <span className="block text-[8px] text-[#786E84] truncate max-w-[54px]">
                              {product.packSize}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#20182E] truncate">
                          {product.name}
                        </p>
                        <p className="text-[11px] text-[#6E657A] truncate">
                          {product.category}
                        </p>
                        <p className="text-[11px] font-mono-admin text-[#544B61] mt-1">
                          Stock:{' '}
                          <strong
                            className={
                              product.stockCount <= 5 ? 'text-[#C85E4E]' : 'text-[#20182E]'
                            }
                          >
                            {product.inStock ? product.stockCount : 0}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-admin font-semibold text-[#20182E]">
                          {qty} sold
                        </span>
                        <span className="font-mono-admin font-semibold text-[#394C9A]">
                          {revenue > 0
                            ? formatInr(revenue)
                            : typeof product.price === 'number'
                            ? formatInr(product.price)
                            : 'Consult'}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E6DEC9] overflow-hidden">
                        <div
                          style={{
                            width: barsReady ? `${barPct}%` : '0%',
                            backgroundColor: '#394C9A',
                          }}
                          className="h-full rounded-full transition-all duration-700 ease-out"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* SECTION 08 — ADMIN TASKS PANEL (Right 4 cols) */}
        <aside className="lg:col-span-4 bg-[#FFFCF7] border border-[#E6DEC9] rounded-[22px] p-5 sm:p-6 shadow-[0_10px_28px_-20px_rgba(32,24,46,0.18)] space-y-4">
          <div>
            <h2 className="font-display-admin text-lg font-bold text-[#20182E]">
              To do today
            </h2>
            <p className="text-xs text-[#6E657A]">
              Live store &amp; clinic action queue
            </p>
          </div>

          <div className="space-y-3">
            {adminTasks.map((task) => {
              const checked = Boolean(completedTaskIds[task.id]);
              return (
                <div
                  key={task.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    checked
                      ? 'bg-[#F5EFE5]/60 border-[#E6DEC9] opacity-65'
                      : task.priority === 'high'
                      ? 'bg-[#FDF6F4] border-[#C85E4E]/25'
                      : 'bg-[#F8F3EA] border-[#E6DEC9]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={`Mark "${task.title}" complete`}
                      onClick={() => toggleTask(task.id)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#658568] border-[#658568] text-white'
                          : 'bg-[#FFFCF7] border-[#C7BFA9] hover:border-[#20182E]'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        {task.icon}
                        <p
                          className={`text-xs font-semibold text-[#20182E] ${
                            checked ? 'line-through' : ''
                          }`}
                        >
                          {task.title}
                        </p>
                      </div>
                      <p className="text-xs text-[#6E657A] leading-relaxed">{task.detail}</p>
                      <button
                        type="button"
                        onClick={() => onNavigateTab(task.tab)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#20182E] text-[#FFFCF7] text-[11px] font-semibold hover:bg-[#2F2442] transition-colors"
                      >
                        {task.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
};
