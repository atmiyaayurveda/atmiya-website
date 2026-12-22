import React, { useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { Bell, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { safeJson } from '../utils/api.ts';
import type { ComingSoonConfig } from '../types.ts';

const DEFAULT_COMING_SOON: ComingSoonConfig = {
  enabled: true,
  count: 1,
  headlineTop: 'A NEW HERBAL FORMULA IS',
  headlineAccent: 'COMING SOON',
  subtitle: 'Rooted in Ayurveda. Crafted with care.',
  badgeText: 'COMING SOON',
  ctaText: 'Notify Me',
  imageUrls: [],
  productIds: [],
};

const LIQUID_GLASS_HERO_ASSETS: Record<string, string> = {
  'prod-respi-shakti': '/assets/coming-soon/prod-respi-shakti.jpg',
  'prod-sugar-veda': '/assets/coming-soon/prod-sugar-veda.jpg',
  'prod-hruday-maram': '/assets/coming-soon/prod-hruday-maram.jpg',
  'prod-castor-oil': '/assets/coming-soon/prod-castor-oil.jpg',
};

const LotusEmblem: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3.2C10.1 6.7 9.6 9.8 12 13.4C14.4 9.8 13.9 6.7 12 3.2Z"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 13.4C8.1 12.5 5.3 10.2 4.3 7.1C7.5 7.5 10.1 9.7 12 13.4Z"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 13.4C15.9 12.5 18.7 10.2 19.7 7.1C16.5 7.5 13.9 9.7 12 13.4Z"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.8 16.4C8.4 14.9 10.1 14.2 12 14.2C13.9 14.2 15.6 14.9 17.2 16.4"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />
  </svg>
);

const MinimalVisualSlot: React.FC<{
  src: string;
  sizeClass: string;
  zClass?: string;
  offsetClass?: string;
}> = ({ src, sizeClass, zClass = 'z-20', offsetClass = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 140, damping: 22, mass: 0.9 });
  const sy = useSpring(py, { stiffness: 140, damping: 22, mass: 0.9 });

  const shiftX = useTransform(sx, [-0.5, 0.5], prefersReduced ? [0, 0] : [-4, 4]);
  const shiftY = useTransform(sy, [-0.5, 0.5], prefersReduced ? [0, 0] : [-3, 3]);

  const isStudioJpg = src.startsWith('/assets/coming-soon/');

  return (
    <div
      ref={ref}
      onPointerMove={(e) => {
        if (!ref.current || prefersReduced) return;
        const r = ref.current.getBoundingClientRect();
        if (!r.width || !r.height) return;
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
      aria-label="Upcoming formulation preview"
      className={`relative select-none flex items-center justify-center overflow-visible ${sizeClass} ${zClass} ${offsetClass}`}
    >
      <motion.img
        style={{
          x: shiftX,
          y: shiftY,
          ...(isStudioJpg
            ? {
                WebkitMaskImage:
                  'radial-gradient(ellipse 52% 56% at 50% 56%, #000 56%, rgba(0,0,0,0.8) 70%, rgba(0,0,0,0.28) 83%, transparent 93%)',
                maskImage:
                  'radial-gradient(ellipse 52% 56% at 50% 56%, #000 56%, rgba(0,0,0,0.8) 70%, rgba(0,0,0,0.28) 83%, transparent 93%)',
              }
            : {}),
        }}
        src={src}
        alt="Upcoming Ayurvedic formulation"
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain scale-[1.4] sm:scale-[1.5] origin-center drop-shadow-[0_14px_24px_rgba(10,3,18,0.65)] pointer-events-none select-none"
      />
    </div>
  );
};

export const ComingSoonSection: React.FC = () => {
  const { settings, products, customerUser } = useStore();
  const cfg = settings.comingSoon || DEFAULT_COMING_SOON;

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [notifyError, setNotifyError] = useState<string | null>(null);

  const visualUrl = useMemo(() => {
    const customImg = (cfg.imageUrls || []).map((u) => u.trim()).find(Boolean);
    if (customImg) return customImg;

    // Fallback to generated liquid-glass assets / existing catalog images if admin hasn't uploaded a custom PNG yet
    const byId = new Map(products.map((p) => [p.id, p]));
    for (const id of cfg.productIds || []) {
      const src = LIQUID_GLASS_HERO_ASSETS[id] || byId.get(id)?.imageUrl || '';
      if (src) return src;
    }
    return '/assets/coming-soon/prod-respi-shakti.jpg';
  }, [cfg.imageUrls, cfg.productIds, products]);

  if (cfg.enabled === false || !visualUrl) return null;

  const submitNotifyEmail = async (emailToUse: string, nameToUse?: string, phoneToUse?: string) => {
    const cleanEmail = emailToUse.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setNotifyError('Please enter a valid email address.');
      return;
    }
    setNotifyError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: (nameToUse || '').trim() || 'Launch Subscriber',
          phone: (phoneToUse || '').trim() || '9999999999',
          email: cleanEmail,
          city: 'India',
          topic: 'Coming Soon Launch Notification',
          message: `Please notify ${cleanEmail} when the upcoming launch goes live.`,
          consent: true,
        }),
      });
      const data = await safeJson<{ error?: string; enquiry?: { reference?: string } }>(resp);
      if (!resp.ok) {
        setNotifyError(data.error || 'Please enter a valid email address.');
      } else {
        void fetch('/api/preorder-notify', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            name: (nameToUse || '').trim() || undefined,
            targetDate: settings.apothecaryPreorderDate || '',
          }),
        }).catch(() => {});
        setSubmittedMsg(`We'll notify you at ${cleanEmail} (${data.enquiry?.reference || 'Confirmed'}).`);
        setNotifyEmail('');
        setNotifyOpen(true);
      }
    } catch {
      setNotifyError('Unable to save notification request right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitNotifyEmail(notifyEmail);
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#160B1E]/92 via-[#22102C]/90 to-[#0B0613]/95 text-[#FFFFFF] py-10 sm:py-12 px-4 sm:px-6 border-y border-white/15">
      <div className="max-w-5xl mx-auto relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* LEFT: COMPACT MINIMAL FROSTED GLASS CARD */}
          <div className="md:col-span-6">
            <div
              className="relative rounded-[24px] p-6 sm:p-7 text-center"
              style={{
                background:
                  'linear-gradient(135deg, rgba(255,255,255,0.09) 0%, rgba(164,92,158,0.07) 55%, rgba(231,198,115,0.06) 100%)',
                border: '1px solid rgba(246, 214, 174, 0.42)',
                boxShadow:
                  '0 18px 44px -16px rgba(8,2,14,0.75), inset 0 1px 8px rgba(255,244,225,0.32)',
              }}
            >
              <div className="space-y-3">
                <div className="space-y-1">
                  <p className="font-editorial text-xl sm:text-2xl font-medium tracking-[0.02em] text-[#FFFFFF]">
                    {cfg.headlineTop}
                  </p>
                  <p className="font-editorial text-2xl sm:text-3xl font-medium tracking-[0.03em] text-[#E7C673]">
                    {cfg.headlineAccent}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-2.5">
                  <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#E7C673]/75" />
                  <LotusEmblem className="w-3.5 h-3.5 text-[#E7C673]" />
                  <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#E7C673]/75" />
                </div>

                <p className="font-editorial text-sm sm:text-base text-[#D6D1E0]">
                  {cfg.subtitle}
                </p>

                {!notifyOpen ? (
                  <div className="pt-1 space-y-1.5">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setSubmittedMsg(null);
                        setNotifyError(null);
                        if (customerUser?.email) {
                          submitNotifyEmail(customerUser.email, customerUser.name, customerUser.phone);
                        } else {
                          setNotifyOpen(true);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-6 py-2 rounded-full text-[#FFFFFF] font-editorial text-sm sm:text-base tracking-wide transition-[filter,transform] duration-200 hover:brightness-110 cursor-pointer disabled:opacity-60"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(145,86,132,0.16) 50%, rgba(255,222,170,0.16) 100%)',
                        border: '1px solid rgba(246, 212, 168, 0.58)',
                        boxShadow:
                          '0 6px 18px rgba(10,3,16,0.45), inset 0 1px 2px rgba(255,255,255,0.55)',
                      }}
                    >
                      <span>{submitting ? 'Saving...' : cfg.ctaText}</span>
                      <Bell className="w-3.5 h-3.5 text-[#FFF1C1]" strokeWidth={1.5} />
                    </button>
                    {notifyError && <p className="text-xs text-rose-300">{notifyError}</p>}
                  </div>
                ) : (
                  <div className="pt-2 text-left rounded-xl bg-[#1A0821]/75 border border-[#E7C673]/35 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-nav uppercase tracking-[0.14em] text-[#E7C673] flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        Early Access Notification
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifyOpen(false)}
                        aria-label="Close notification form"
                        className="text-[#E8DFD0]/75 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {submittedMsg ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-300">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{submittedMsg}</span>
                      </div>
                    ) : (
                      <form onSubmit={handleNotifySubmit} className="space-y-2">
                        <input
                          type="email"
                          required
                          placeholder="Enter your email address"
                          value={notifyEmail}
                          onChange={(e) => setNotifyEmail(e.target.value)}
                          className="w-full min-h-[38px] px-3 rounded-lg plum-input text-xs"
                        />
                        {notifyError && <p className="text-xs text-rose-300">{notifyError}</p>}
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full min-h-[36px] rounded-full bg-[#E7C673] text-[#24152F] hover:bg-[#FFF1C1] text-[11px] font-nav uppercase tracking-[0.1em] font-bold transition disabled:opacity-50"
                        >
                          {submitting ? 'Saving...' : 'Notify Me on Launch'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: SINGLE MINIMAL UPLOADED PNG / IMAGE SHOWCASE */}
          <div className="md:col-span-6 relative flex items-center justify-center min-h-[220px] sm:min-h-[250px] overflow-visible">
            <MinimalVisualSlot
              src={visualUrl}
              sizeClass="w-[180px] sm:w-[220px] h-[220px] sm:h-[250px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
