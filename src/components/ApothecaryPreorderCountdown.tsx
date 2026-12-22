import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

interface ApothecaryPreorderCountdownProps {
  targetDate?: string;
  headline?: string;
  subtitle?: string;
  onExpired?: () => void;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function getTimeRemaining(targetDate?: string): TimeRemaining {
  const parsedMs = targetDate ? Date.parse(targetDate) : NaN;
  if (Number.isNaN(parsedMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: false };
  }
  const diff = parsedMs - Date.now();
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, expired: false };
}

function pad2(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export const ApothecaryPreorderCountdown: React.FC<ApothecaryPreorderCountdownProps> = ({
  targetDate,
  headline,
  subtitle,
  onExpired,
}) => {
  const { customerUser } = useStore();
  const [remaining, setRemaining] = useState<TimeRemaining>(() => getTimeRemaining(targetDate));
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const expiredTriggeredRef = useRef(false);

  useEffect(() => {
    expiredTriggeredRef.current = false;
    const initial = getTimeRemaining(targetDate);
    setRemaining(initial);
    if (initial.expired && !expiredTriggeredRef.current) {
      expiredTriggeredRef.current = true;
      onExpired?.();
    }
    const timer = window.setInterval(() => {
      const next = getTimeRemaining(targetDate);
      setRemaining(next);
      if (next.expired && !expiredTriggeredRef.current) {
        expiredTriggeredRef.current = true;
        onExpired?.();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [targetDate, onExpired]);

  const submitNotify = async (targetEmail: string, targetName?: string) => {
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/preorder-notify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          name: targetName || undefined,
          targetDate: targetDate || '',
        }),
      });
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}));
        setErrorMsg(d.error || 'Could not register your notification. Please try again.');
        return;
      }
      setSubmittedEmail(cleanEmail);
      setEmail('');
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitNotify(email);
  };

  const segments = [
    { value: pad2(remaining.days), label: 'DAYS' },
    { value: pad2(remaining.hours), label: 'HOURS' },
    { value: pad2(remaining.minutes), label: 'MINUTES' },
    { value: pad2(remaining.seconds), label: 'SECONDS' },
  ];

  return (
    <div
      data-testid="apothecary-preorder"
      className="relative w-full rounded-[32px] overflow-hidden border border-white/15 bg-[#06040D] px-5 sm:px-10 py-14 sm:py-20 text-center shadow-[0_32px_90px_-30px_rgba(3,1,8,0.95)] font-['Inter',system-ui,sans-serif]"
    >
      {/* Subtle Ambient Glows matching reference */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full blur-3xl opacity-45"
        style={{ background: 'radial-gradient(circle, rgba(114, 72, 184, 0.42), transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-45"
        style={{ background: 'radial-gradient(circle, rgba(200, 43, 82, 0.34), transparent 70%)' }}
      />

      <div className="relative z-10 max-w-3xl mx-auto flex flex-col items-center">
        {/* Eyebrow */}
        <p className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.26em] text-[#B998FF] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#B998FF]" aria-hidden="true" />
          Coming Soon
        </p>

        {/* Main Headline (Heavy geometric sans matching reference) */}
        <h3 className="mt-5 text-4xl sm:text-6xl lg:text-[68px] font-black tracking-[-0.035em] text-[#FFFFFF] leading-[1.02]">
          {headline?.trim() || 'The wait ends soon.'}
        </h3>

        {/* Subtitle */}
        <p className="mt-4 text-sm sm:text-base font-normal text-[#A8A3B8] max-w-lg leading-relaxed">
          {remaining.expired
            ? 'Pre-order is now open.'
            : subtitle?.trim() || 'Pre order starts in'}
        </p>

        {/* Countdown Timer */}
        <div
          className="mt-10 sm:mt-12 flex items-start justify-center gap-2 sm:gap-5 md:gap-7 select-none"
          aria-live="off"
        >
          {segments.map((seg, idx) => (
            <React.Fragment key={seg.label}>
              <div className="flex flex-col items-center min-w-[58px] sm:min-w-[96px] md:min-w-[116px]">
                <span className="text-4xl sm:text-6xl md:text-[78px] font-black leading-none tracking-[-0.03em] tabular-nums bg-gradient-to-b from-[#FFFFFF] via-[#E8E6F0] to-[#9E99AD] bg-clip-text text-transparent">
                  {seg.value}
                </span>
                <span className="mt-3 text-[9px] sm:text-[11px] uppercase tracking-[0.22em] text-[#8E88A0] font-semibold">
                  {seg.label}
                </span>
              </div>

              {idx < segments.length - 1 && (
                <div
                  aria-hidden="true"
                  className="flex flex-col gap-2 sm:gap-3 pt-2.5 sm:pt-4 md:pt-5"
                >
                  <span className="w-1.5 h-1.5 sm:w-2.5 sm:h-2.5 rounded-[2px] bg-white/15" />
                  <span className="w-1.5 h-1.5 sm:w-2.5 sm:h-2.5 rounded-[2px] bg-white/15" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Early Access Notify Controls */}
        <div className="mt-10 sm:mt-12 w-full max-w-md flex flex-col items-center">
          {submittedEmail ? (
            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-xs sm:text-sm font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                You&apos;re on the list! We&apos;ll email <strong>{submittedEmail}</strong> as soon as pre-order starts.
              </span>
            </div>
          ) : customerUser?.email ? (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitNotify(customerUser.email, customerUser.name)}
                className="px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#8E3CE8] via-[#C82B52] to-[#E64C88] text-white text-xs sm:text-sm font-semibold tracking-wide inline-flex items-center justify-center gap-2 hover:opacity-95 transition disabled:opacity-60 cursor-pointer shadow-[0_10px_28px_-6px_rgba(200,43,82,0.55)]"
              >
                <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="mt-3 text-[11px] text-[#8E88A0]">
                Notification will be sent to your registered email: <span className="text-[#E8E6F0]">{customerUser.email}</span>
              </p>
            </>
          ) : (
            <>
              <form
                onSubmit={handleGuestSubmit}
                className="w-full flex flex-col sm:flex-row items-stretch rounded-xl overflow-hidden border border-white/15 bg-white/[0.04] focus-within:border-[#B998FF]/60 transition"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email for early access"
                  className="flex-1 min-w-0 px-4 py-3 bg-transparent text-xs sm:text-sm text-[#FFFFFF] placeholder:text-[#8E88A0] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-3 bg-gradient-to-r from-[#8E3CE8] via-[#C82B52] to-[#E64C88] text-white text-xs font-semibold tracking-wide inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition disabled:opacity-60 shrink-0 cursor-pointer"
                >
                  <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
              <p className="mt-3 text-[11px] text-[#7A748B]">
                No spam. Unsubscribe anytime. Early access spots are limited.
              </p>
            </>
          )}
          {errorMsg && <p className="mt-2 text-xs text-rose-400">{errorMsg}</p>}
        </div>
      </div>
    </div>
  );
};
