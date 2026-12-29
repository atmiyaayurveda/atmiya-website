import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  Sparkles,
  Stethoscope,
  Tag,
  UserCheck,
  Video,
} from 'lucide-react';
import { auth } from '../firebase.ts';
import { useStore } from '../context/StoreContext.tsx';
import {
  saveConsultationToFirestore,
  saveCustomerToFirestore,
  saveSlotLockToFirestore,
} from '../services/firestoreSync.ts';
import { buildApiHeaders } from '../utils/cookies.ts';
import { safeJson } from '../utils/api.ts';
import type {
  ConsultationEnquiry,
  ConsultationMode,
  CouponCode,
  SlotLockRecord,
} from '../types.ts';

interface SlotStatus {
  time: string;
  booked: boolean;
  passed?: boolean;
  lockedUntil: string | null;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MIN_ADVANCE_BOOKING_DAYS = 7;

function getIstTodayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function addDaysYmd(ymd: string, days: number): string {
  const base = new Date(`${ymd}T12:00:00+05:30`);
  base.setUTCDate(base.getUTCDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(base);
}

function formatTypedDobInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseTypedDobToYmd(input: string, maxYmd: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const dt = new Date(year, month - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) {
    return null;
  }
  const ymd = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (ymd > maxYmd) return null;
  return ymd;
}

function formatReadableDate(ymd: string): string {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getCashfreeCheckoutFn() {
  return (window as unknown as {
    Cashfree?: (opts: { mode: string }) => {
      checkout: (opts: { paymentSessionId: string; redirectTarget: string }) => unknown;
    };
  }).Cashfree;
}

async function launchCashfreeCheckout(paymentSessionId: string, environment: string): Promise<void> {
  const existing = getCashfreeCheckoutFn();
  if (existing) {
    const cf = existing({ mode: environment || 'sandbox' });
    await Promise.resolve(cf.checkout({ paymentSessionId, redirectTarget: '_self' }));
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = async () => {
      try {
        const cfFn = getCashfreeCheckoutFn();
        if (!cfFn) {
          reject(new Error('Cashfree payment SDK could not initialize. Please try again.'));
          return;
        }
        const cf = cfFn({ mode: environment || 'sandbox' });
        await Promise.resolve(cf.checkout({ paymentSessionId, redirectTarget: '_self' }));
        resolve();
      } catch (err) {
        reject(err);
      }
    };
    script.onerror = () =>
      reject(new Error('Unable to load Cashfree payment SDK. Please check your internet connection or disable ad-blockers.'));
    document.body.appendChild(script);
  });
}

export const ConsultationForm: React.FC<{ defaultMode?: ConsultationMode }> = ({
  defaultMode = 'in-person',
}) => {
  const { doctors, settings, customerUser, customerToken, firebaseUser } = useStore();

  const todayYmd = useMemo(() => getIstTodayYmd(), []);
  const minBookableYmd = useMemo(() => addDaysYmd(todayYmd, MIN_ADVANCE_BOOKING_DAYS), [todayYmd]);
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = minBookableYmd.split('-').map(Number);
    return [y, (m || 1) - 1];
  }, [minBookableYmd]);

  // Step 1: Mode ('in-person' first, 'video' second)
  const [consultationMode, setConsultationMode] = useState<ConsultationMode>(defaultMode);

  // Step 2: Doctor Selection (Dr. Sahaj & Dr. Pranita)
  const availableDoctors = useMemo(() => {
    const sahaj = doctors.find((d) => d.id === 'doc-sahaj') || {
      id: 'doc-sahaj',
      name: 'Dr. Sahaj S. Shah',
      role: 'Founder & Director — Atmiya Ayurveda',
      title: 'Senior Ayurveda Consultant',
      qualifications: ['BAMS', 'MS Surgery (Ayurveda)', 'Fellowship in Integrative Oncology'],
      bio: '',
      consultationFocus: [],
      photoUrl: null,
    };
    const pranita = doctors.find((d) => d.id === 'doc-pranita') || {
      id: 'doc-pranita',
      name: 'Dr. Pranita S. Shah',
      role: 'Co-Founder — Atmiya Ayurveda',
      title: 'Senior Ayurveda Physician',
      qualifications: ['BAMS', 'MD Medicine (Ayurveda)'],
      bio: '',
      consultationFocus: [],
      photoUrl: null,
    };
    return [sahaj, pranita] as const;
  }, [doctors]);

  const [doctorId, setDoctorId] = useState<'doc-sahaj' | 'doc-pranita'>('doc-sahaj');
  const [website, setWebsite] = useState('');

  const activeDoctorSchedule = useMemo(() => {
    return settings.doctorSchedules?.find((s) => s.doctorId === doctorId) || null;
  }, [settings.doctorSchedules, doctorId]);

  // Step 3: Calendar Date Picker
  const [calYear, setCalYear] = useState<number>(todayYear);
  const [calMonth, setCalMonth] = useState<number>(todayMonth);
  const [selectedDate, setSelectedDate] = useState<string>(minBookableYmd);

  // Step 4: Time Slots & Lock-until-appointment Status
  const [slots, setSlots] = useState<SlotStatus[]>([]);
  const [doctorAvailable, setDoctorAvailable] = useState(true);
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState<string>('');

  // Step 5: Patient Details & Auto Fee Calculation
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);

  // Coupon & Offers State
  const [activeCoupons, setActiveCoupons] = useState<CouponCode[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null,
  );
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Live Fee Preview (Authoritatively enforced server-side)
  const [feeInfo, setFeeInfo] = useState<{
    feeAmount: number;
    isFollowUp: boolean;
    label: string;
  }>({
    feeAmount: defaultMode === 'in-person' ? 1500 : 1000,
    isFollowUp: false,
    label:
      defaultMode === 'in-person'
        ? 'In-Person Consultation (Andheri West, Mumbai)'
        : 'Online Video Consultation (First-Time)',
  });

  // Payment & Submission States
  const [submitting, setSubmitting] = useState(false);
  const [verifyingBooking, setVerifyingBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConsultationEnquiry | null>(null);

  // Autofill from logged-in customer
  useEffect(() => {
    if (!customerUser) return;
    setFullName((prev) => prev || customerUser.name || '');
    setEmail((prev) => prev || customerUser.email || '');
    setPhone((prev) => prev || customerUser.phone || '');
    const defaultCity = customerUser.addresses?.[0]?.city;
    if (defaultCity) setCity((prev) => prev || defaultCity);
  }, [customerUser]);

  // Fetch Slots when doctorId or selectedDate changes
  const fetchSlots = useCallback(async () => {
    if (!doctorId || !selectedDate) return;
    setSlotsLoading(true);
    try {
      const resp = await fetch(
        `/api/consultations/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(selectedDate)}`,
      );
      if (resp.ok) {
        const data = await safeJson<{
          doctorAvailable?: boolean;
          unavailableReason?: string | null;
          slots?: SlotStatus[];
        }>(resp, {});
        setDoctorAvailable(data.doctorAvailable !== false);
        setUnavailableReason(data.unavailableReason || null);
        const nextSlots = Array.isArray(data.slots) ? data.slots : [];
        setSlots(nextSlots);
        setSelectedTimeSlot((prev) => {
          const match = nextSlots.find((s) => s.time === prev && !s.booked && !s.passed);
          return match ? prev : '';
        });
      }
    } catch {
      // Keep UI responsive
    } finally {
      setSlotsLoading(false);
    }
  }, [doctorId, selectedDate]);

  useEffect(() => {
    void fetchSlots();
  }, [fetchSlots]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/coupons/active?scope=consultation', { credentials: 'same-origin' })
      .then((r) => (r.ok ? safeJson<{ coupons?: CouponCode[] }>(r, { coupons: [] }) : { coupons: [] }))
      .then((d) => {
        if (!cancelled && Array.isArray(d.coupons)) {
          setActiveCoupons(d.coupons);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const validateConsultationCoupon = useCallback(async (rawCode: string, fee: number) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setAppliedCoupon(null);
      setCouponError(null);
      return;
    }
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: trimmed,
          subtotal: fee,
          scope: 'consultation',
          email,
          phone,
        }),
      });
      const data = await safeJson<{ error?: string; coupon?: CouponCode; discountAmount?: number }>(resp);
      if (!resp.ok || !data.coupon) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Coupon code is not valid.');
      } else {
        const cappedDiscount = Math.min(Math.max(0, fee - 1), Number(data.discountAmount || 0));
        setAppliedCoupon({ code: data.coupon.code, discountAmount: cappedDiscount });
        setCouponInput(data.coupon.code);
      }
    } catch {
      setCouponError('Unable to validate coupon right now.');
    } finally {
      setValidatingCoupon(false);
    }
  }, []);

  useEffect(() => {
    if (appliedCoupon?.code) {
      void validateConsultationCoupon(appliedCoupon.code, feeInfo.feeAmount);
    }
  }, [feeInfo.feeAmount, appliedCoupon?.code, validateConsultationCoupon]);

  const consultationDiscount = appliedCoupon?.discountAmount || 0;
  const payableFee = Math.max(1, Math.round((feeInfo.feeAmount - consultationDiscount) * 100) / 100);

  // Dynamic Fee Check (In-Person: ₹1500 First / ₹500 Followup | Video: ₹1000 First / ₹350 Followup)
  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        const headers = buildApiHeaders(customerToken);
        if (auth.currentUser && auth.currentUser.emailVerified) {
          try {
            headers['X-Firebase-Id-Token'] = await auth.currentUser.getIdToken();
          } catch {
            // ignore optional Firebase token lookup failure
          }
        }
        const effectiveEmail = email.trim() || customerUser?.email || '';
        const effectivePhone = phone.trim() || customerUser?.phone || '';
        const resp = await fetch(
          `/api/consultations/fee-check?mode=${encodeURIComponent(consultationMode)}&email=${encodeURIComponent(effectiveEmail)}&phone=${encodeURIComponent(effectivePhone)}`,
          { credentials: 'same-origin', headers },
        );
        if (resp.ok) {
          const data = await safeJson<{
            feeAmount: number;
            isFollowUp: boolean;
            label: string;
          }>(resp);
          setFeeInfo(data);
        }
      } catch {
        setFeeInfo({
          feeAmount: consultationMode === 'in-person' ? 1500 : 1000,
          isFollowUp: false,
          label:
            consultationMode === 'in-person'
              ? 'In-Person Consultation (Andheri West, Mumbai)'
              : 'Online Video Consultation (First-Time)',
        });
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [
    consultationMode,
    email,
    phone,
    customerToken,
    customerUser?.id,
    customerUser?.email,
    customerUser?.phone,
    firebaseUser?.uid,
  ]);

  // Handle Cashfree return URL ?booking_ref=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const bookingRef = params.get('booking_ref');
    if (!bookingRef) return;

    let cancelled = false;
    setVerifyingBooking(true);
    setError(null);

    (async () => {
      try {
        const headers = buildApiHeaders(customerToken, { 'Content-Type': 'application/json' });
        if (auth.currentUser && auth.currentUser.emailVerified) {
          try {
            headers['X-Firebase-Id-Token'] = await auth.currentUser.getIdToken();
          } catch {
            // ignore
          }
        }
        const resp = await fetch('/api/consultations/verify', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ bookingReference: bookingRef }),
        });
        const data = (await resp.json().catch(() => ({}))) as {
          error?: string;
          enquiry?: ConsultationEnquiry;
          slotLock?: SlotLockRecord | null;
        };

        if (cancelled) return;
        if (!resp.ok || !data.enquiry) {
          setError(data.error || 'Could not verify consultation payment.');
          return;
        }

        if (data.enquiry.paymentStatus === 'paid') {
          setConfirmedBooking(data.enquiry);
          if (auth.currentUser && auth.currentUser.emailVerified) {
            try {
              if (customerUser && customerUser.id === auth.currentUser.uid) {
                await saveCustomerToFirestore(customerUser, 'google');
              }
              await saveConsultationToFirestore({
                ...data.enquiry,
                userId: auth.currentUser.uid,
              });
              if (data.slotLock) {
                await saveSlotLockToFirestore(data.slotLock);
              }
            } catch (syncErr) {
              console.warn('Firestore consultation sync deferred:', syncErr);
            }
          }
          void fetchSlots();
        } else if (data.enquiry.paymentStatus === 'failed') {
          setError(
            'Your Cashfree payment was cancelled or expired. The selected slot has been released—please pick a slot and try again.',
          );
          void fetchSlots();
        } else {
          setError(
            `Payment for booking ${data.enquiry.reference} is still pending. Complete your payment or contact the clinic if already debited.`,
          );
        }
      } catch {
        if (!cancelled) {
          setError('Network error while verifying your Cashfree appointment payment.');
        }
      } finally {
        if (!cancelled) setVerifyingBooking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [customerUser, fetchSlots]);

  // Calendar grid cells for current month view
  const calendarCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; ymd: string | null }> = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, ymd: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(calMonth + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, ymd: `${calYear}-${mm}-${dd}` });
    }
    return cells;
  }, [calYear, calMonth]);

  const canGoPrevMonth =
    calYear > todayYear || (calYear === todayYear && calMonth > todayMonth);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (calMonth === 0) {
      setCalYear((y) => y - 1);
      setCalMonth(11);
    } else {
      setCalMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (calMonth === 11) {
      setCalYear((y) => y + 1);
      setCalMonth(0);
    } else {
      setCalMonth((m) => m + 1);
    }
  };

  const selectedDoctor =
    availableDoctors.find((d) => d.id === doctorId) || availableDoctors[0];

  // Auto-fill city and state from PIN / Zip code using India Post API proxy
  useEffect(() => {
    const cleanPin = pinCode.trim();
    if (!/^\d{6}$/.test(cleanPin)) return;
    const controller = new AbortController();
    fetch(`/api/pincode/${cleanPin}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { city?: string; state?: string }) => {
        if (data.city) setCity(data.city);
        if (data.state) setStateName(data.state);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [pinCode]);

  const handleBookAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const missing: string[] = [];
    if (!selectedDate) missing.push('Appointment Date');
    if (!selectedTimeSlot) missing.push('Time Slot');
    if (!fullName.trim()) missing.push('Full Name');
    if (!dateOfBirth.trim()) missing.push('Date of Birth');
    if (!phone.trim()) missing.push('Phone Number');
    if (!email.trim()) missing.push('Email Address');
    if (!pinCode.trim()) missing.push('PIN / Zip Code');
    if (!city.trim()) missing.push('City');
    if (!stateName.trim()) missing.push('State');
    if (!consent) missing.push('Consent checkbox');

    if (missing.length > 0) {
      setError(`Missing: ${missing.join(', ')}.`);
      return;
    }
    const parsedDobYmd = parseTypedDobToYmd(dateOfBirth, todayYmd);
    if (!parsedDobYmd) {
      setError('Invalid Date of Birth: please enter DD/MM/YYYY (e.g. 14/08/1992).');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `con-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const headers = buildApiHeaders(customerToken, {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      });
      if (auth.currentUser && auth.currentUser.emailVerified) {
        try {
          headers['X-Firebase-Id-Token'] = await auth.currentUser.getIdToken();
        } catch {
          // ignore
        }
      }
      const resp = await fetch('/api/consultations', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          fullName,
          phone,
          email,
          pinCode: pinCode.trim(),
          city: city.trim(),
          state: stateName.trim(),
          dateOfBirth: parsedDobYmd,
          couponCode: appliedCoupon?.code || null,
          consultationMode,
          doctorId,
          preferredDate: selectedDate,
          timeSlot: selectedTimeSlot,
          message,
          consent,
          website,
          clientOrigin: window.location.origin,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        enquiry?: ConsultationEnquiry;
        slotLock?: SlotLockRecord;
        cashfree?: { paymentSessionId?: string; environment?: string };
      };

      if (!resp.ok) {
        if (resp.status === 409) {
          void fetchSlots();
        }
        setError(data.error || 'Unable to book consultation slot. Please review your details.');
        return;
      }

      if (data.enquiry && auth.currentUser && auth.currentUser.emailVerified) {
        try {
          if (customerUser && customerUser.id === auth.currentUser.uid) {
            await saveCustomerToFirestore(customerUser, 'google');
          }
          await saveConsultationToFirestore({
            ...data.enquiry,
            userId: auth.currentUser.uid,
          });
          if (data.slotLock) {
            await saveSlotLockToFirestore(data.slotLock);
          }
        } catch (syncErr) {
          console.warn('Firestore consultation backup deferred:', syncErr);
        }
      }

      if (data.cashfree?.paymentSessionId) {
        await launchCashfreeCheckout(
          data.cashfree.paymentSessionId,
          data.cashfree.environment || 'sandbox',
        );
        return;
      }

      setError('Cashfree payment session could not be created. Please try again.');
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Network error while initiating Cashfree payment. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (verifyingBooking) {
    return (
      <div className="plum-card rounded-[28px] p-8 sm:p-12 text-center space-y-4">
        <div className="w-12 h-12 rounded-full border-2 border-[#D4AF37]/40 border-t-[#D4AF37] animate-spin mx-auto" />
        <h3 className="font-editorial text-2xl sm:text-3xl text-[#FFFCF5]">
          Confirming Your Cashfree Appointment Payment...
        </h3>
        <p className="text-sm text-[#E8DFD0]/85">
          Please wait a moment while we verify your payment and lock your consultation slot.
        </p>
      </div>
    );
  }

  if (confirmedBooking) {
    return (
      <div className="plum-card rounded-[28px] p-7 sm:p-10 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-400/18 border border-emerald-300/35 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-emerald-300" />
          </div>
          <div>
            <p className="text-[11px] font-nav uppercase tracking-[0.16em] text-emerald-300 font-semibold">
              Payment Verified · Appointment Confirmed
            </p>
            <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FFFCF5] mt-1">
              Appointment Booked
            </h3>
            <p className="text-sm text-[#E8DFD0]/90 mt-1">
              Thank you, <strong className="text-[#FFFCF5]">{confirmedBooking.fullName}</strong>. Your
              appointment reference is{' '}
              <span className="font-semibold font-numeric text-[#E7D3A1]">
                {confirmedBooking.reference}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white/6 border border-[#D4AF37]/20 p-4 space-y-1">
            <p className="text-[11px] font-nav uppercase tracking-wider text-[#D4AF37]">
              Consultation Type
            </p>
            <p className="text-sm font-semibold text-[#FFFCF5]">
              {confirmedBooking.consultationType}
            </p>
          </div>
          <div className="rounded-2xl bg-white/6 border border-[#D4AF37]/20 p-4 space-y-1">
            <p className="text-[11px] font-nav uppercase tracking-wider text-[#D4AF37]">Doctor</p>
            <p className="text-sm font-semibold text-[#FFFCF5]">
              {confirmedBooking.doctorName || 'Atmiya Ayurveda Physician'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/6 border border-[#D4AF37]/20 p-4 space-y-1">
            <p className="text-[11px] font-nav uppercase tracking-wider text-[#D4AF37]">
              Date &amp; Time Slot
            </p>
            <p className="text-sm font-semibold text-[#FFFCF5]">
              {formatReadableDate(confirmedBooking.preferredDate)} · {confirmedBooking.timeSlot}
            </p>
            <p className="text-[11px] text-emerald-300 flex items-center gap-1 pt-0.5">
              <Lock className="w-3 h-3" /> Slot Booked until appointment time
            </p>
          </div>
          <div className="rounded-2xl bg-white/6 border border-[#D4AF37]/20 p-4 space-y-1">
            <p className="text-[11px] font-nav uppercase tracking-wider text-[#D4AF37]">
              Paid via Cashfree
            </p>
            <p className="text-lg font-bold font-numeric text-[#FFFCF5]">
              ₹{(confirmedBooking.feeAmount || 0).toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-[#E8DFD0]/75">
              Clinic alert sent to atmiyaayurveda@gmail.com
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setConfirmedBooking(null);
            setMessage('');
            window.history.replaceState({}, '', '/consultations');
          }}
          className="min-h-[44px] px-6 py-2.5 rounded-full border border-[#D4AF37]/45 text-[#E7D3A1] hover:bg-white/10 text-xs font-nav tracking-[0.1em] uppercase font-semibold transition-colors"
        >
          Book Another Appointment
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleBookAndPay}
      className="plum-card rounded-[28px] p-5 sm:p-8 lg:p-9 space-y-8"
      noValidate
    >
      <div className="sr-only" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </label>
      </div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D4AF37]/20 pb-5">
        <div>
          <p className="text-[11px] font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
            Guided Appointment Booking
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FFFCF5] mt-1">
            Book Appointment
          </h2>
        </div>
        <div className="rounded-2xl bg-white/8 border border-[#D4AF37]/30 px-4 py-2.5 text-right shrink-0">
          <p className="text-[10px] font-nav uppercase tracking-[0.14em] text-[#E7D3A1]">
            Consultation Fee
          </p>
          <p className="text-xl font-bold font-numeric text-[#FFFCF5]">
            ₹{feeInfo.feeAmount.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* STEP 1: CONSULTATION TYPE */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-nav tracking-[0.14em] uppercase text-[#E7D3A1] font-semibold">
          <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[11px] text-[#FFFCF5]">
            1
          </span>
          Select Consultation Mode
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setConsultationMode('in-person')}
            className={`text-left rounded-2xl p-5 transition-all border ${
              consultationMode === 'in-person'
                ? 'bg-[#D4AF37]/16 border-[#D4AF37] shadow-[0_0_24px_rgba(212,175,55,0.18)]'
                : 'bg-white/5 border-white/15 hover:border-[#D4AF37]/45'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#E7D3A1] shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="px-3 py-0.5 rounded-full text-xs font-bold font-numeric bg-white/12 text-[#FFFCF5] border border-white/20">
                  ₹1,500 First-Time
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-numeric bg-emerald-400/18 text-emerald-200 border border-emerald-300/30">
                  ₹500 Followup Appointment
                </span>
              </div>
            </div>
            <h3 className="font-editorial text-xl font-semibold text-[#FFFCF5] mt-3">
              In-Person Consultation
            </h3>
            <p className="text-xs text-[#E8DFD0]/80 mt-1 leading-relaxed">
              Visit our Andheri West, Mumbai clinic for Nadi Pariksha pulse diagnosis. ₹1,500
              first-time; subsequent in-person visits are ₹500.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setConsultationMode('video')}
            className={`text-left rounded-2xl p-5 transition-all border ${
              consultationMode === 'video'
                ? 'bg-[#D4AF37]/16 border-[#D4AF37] shadow-[0_0_24px_rgba(212,175,55,0.18)]'
                : 'bg-white/5 border-white/15 hover:border-[#D4AF37]/45'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#E7D3A1] shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="px-3 py-0.5 rounded-full text-xs font-bold font-numeric bg-white/12 text-[#FFFCF5] border border-white/20">
                  ₹1,000 First-Time
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold font-numeric bg-emerald-400/18 text-emerald-200 border border-emerald-300/30">
                  ₹350 Followup Appointment
                </span>
              </div>
            </div>
            <h3 className="font-editorial text-xl font-semibold text-[#FFFCF5] mt-3">
              Online Video Consultation
            </h3>
            <p className="text-xs text-[#E8DFD0]/80 mt-1 leading-relaxed">
              First-time video session ₹1,000. Every subsequent video appointment is automatically
              ₹350 (Followup Appointment).
            </p>
          </button>
        </div>
      </div>

      {/* STEP 2: SELECT DOCTOR */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-nav tracking-[0.14em] uppercase text-[#E7D3A1] font-semibold">
          <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[11px] text-[#FFFCF5]">
            2
          </span>
          Choose Your Doctor
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {availableDoctors.map((doc) => {
            const isSelected = doctorId === doc.id;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorId(doc.id as 'doc-sahaj' | 'doc-pranita')}
                className={`text-left rounded-2xl p-4 sm:p-5 transition-all border flex items-start gap-3.5 ${
                  isSelected
                    ? 'bg-[#D4AF37]/16 border-[#D4AF37] shadow-[0_0_24px_rgba(212,175,55,0.18)]'
                    : 'bg-white/5 border-white/15 hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="w-12 h-12 rounded-2xl bg-[#24152F] border border-[#D4AF37]/30 flex items-center justify-center text-[#E7D3A1] font-editorial text-lg font-semibold shrink-0 overflow-hidden">
                  {doc.photoUrl ? (
                    <img src={doc.photoUrl} alt={doc.name} className="w-full h-full object-cover" />
                  ) : (
                    <Stethoscope className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-editorial text-lg sm:text-xl font-semibold text-[#FFFCF5] truncate">
                      {doc.name}
                    </h4>
                    {isSelected && <UserCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                  </div>
                  <p className="text-[11px] font-nav text-[#E7D3A1] font-medium">{doc.title}</p>
                  <p className="text-[11px] text-[#E8DFD0]/75 mt-1 line-clamp-2">
                    {doc.qualifications.join(' · ')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 3 & 4: CALENDAR + TIME SLOTS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-nav tracking-[0.14em] uppercase text-[#E7D3A1] font-semibold">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[11px] text-[#FFFCF5]">
              3
            </span>
            Select Date on Calendar
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/12 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handlePrevMonth}
                disabled={!canGoPrevMonth}
                aria-label="Previous month"
                className="w-9 h-9 rounded-full border border-white/20 text-[#FFFCF5] hover:border-[#D4AF37] flex items-center justify-center disabled:opacity-35"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-sm font-semibold text-[#FFFCF5]">
                <Calendar className="w-4 h-4 text-[#D4AF37]" />
                <span>
                  {MONTH_NAMES[calMonth]} {calYear}
                </span>
              </div>
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="w-9 h-9 rounded-full border border-white/20 text-[#FFFCF5] hover:border-[#D4AF37] flex items-center justify-center"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-nav uppercase tracking-wider text-[#E7D3A1]/85 font-semibold">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.ymd) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }
                const isTooSoon = cell.ymd < minBookableYmd;
                const dow = new Date(`${cell.ymd}T12:00:00+05:30`).getDay();
                const isDocOff =
                  activeDoctorSchedule !== null &&
                  (!activeDoctorSchedule.availableDays.includes(dow) ||
                    activeDoctorSchedule.blockedDates.includes(cell.ymd));
                const disabledDay = isTooSoon || isDocOff;
                const isSelected = cell.ymd === selectedDate;
                const isToday = cell.ymd === todayYmd;

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    disabled={disabledDay}
                    title={
                      isTooSoon
                        ? `Minimum ${MIN_ADVANCE_BOOKING_DAYS} days advance booking required`
                        : isDocOff
                        ? `${selectedDoctor.name} is unavailable on this date`
                        : undefined
                    }
                    onClick={() => setSelectedDate(cell.ymd!)}
                    className={`h-9 rounded-xl text-xs font-medium font-numeric transition-all ${
                      disabledDay
                        ? 'text-white/25 cursor-not-allowed line-through'
                        : isSelected
                        ? 'bg-[#D4AF37] text-[#24152F] font-bold shadow-[0_0_14px_rgba(212,175,55,0.45)]'
                        : isToday
                        ? 'border border-[#D4AF37]/70 text-[#FFFCF5] hover:bg-white/12'
                        : 'text-[#E8DFD0] hover:bg-white/12'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/25 px-3 py-2 text-[11px] leading-relaxed text-[#E8DFD0]">
              Minimum <strong className="text-[#E7D3A1]">{MIN_ADVANCE_BOOKING_DAYS} days advance booking</strong> required
              (earliest: <span className="font-numeric text-[#FFFCF5]">{formatReadableDate(minBookableYmd)}</span>). For urgent consultations, please contact us on{' '}
              <a
                href="https://wa.me/919769365699"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[#E7D3A1] hover:text-[#FFFCF5]"
              >
                WhatsApp (+91 97693 65699)
              </a>{' '}
              or via the <strong className="text-[#E7D3A1]">Atmiya chatbot</strong>.
            </div>
          </div>
        </div>

        <div className="xl:col-span-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-nav tracking-[0.14em] uppercase text-[#E7D3A1] font-semibold">
              <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[11px] text-[#FFFCF5]">
                4
              </span>
              Select Time Slot
            </div>
            <span className="text-[11px] text-[#E8DFD0]/80">{formatReadableDate(selectedDate)}</span>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/12 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-[11px] text-[#E8DFD0]/80 border-b border-white/10 pb-2.5">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
                {selectedDoctor.name}
              </span>
              <span>Reserved until appointment time</span>
            </div>

            {slotsLoading ? (
              <div className="py-10 text-center text-xs text-[#E8DFD0]/75">
                Loading slot availability...
              </div>
            ) : !doctorAvailable ? (
              <div className="py-8 px-4 text-center text-xs text-[#E8DFD0]/85 space-y-1">
                <p className="font-semibold text-[#E7D3A1]">
                  {unavailableReason || `${selectedDoctor.name} is unavailable on this date.`}
                </p>
                <p>Please select another highlighted date on the calendar.</p>
              </div>
            ) : slots.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#E8DFD0]/80">
                No active time slots configured for this date. Please select another date.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {slots.map((slot) => {
                  const isDisabled = slot.booked || Boolean(slot.passed);
                  const isSelected = selectedTimeSlot === slot.time && !isDisabled;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => setSelectedTimeSlot(slot.time)}
                      className={`rounded-xl px-3 py-2.5 text-center transition-all border ${
                        slot.booked
                          ? 'bg-[#24152F]/75 border-rose-300/20 text-white/45 cursor-not-allowed'
                          : slot.passed
                          ? 'bg-white/4 border-white/8 text-white/30 cursor-not-allowed'
                          : isSelected
                          ? 'bg-[#D4AF37] border-[#D4AF37] text-[#24152F] font-bold shadow-[0_0_16px_rgba(212,175,55,0.4)]'
                          : 'bg-white/6 border-white/14 text-[#FFFCF5] hover:border-[#D4AF37]/60 hover:bg-white/12'
                      }`}
                    >
                      <span className="block text-xs font-semibold font-numeric">{slot.time}</span>
                      {slot.booked ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-rose-200/90">
                          <Lock className="w-2.5 h-2.5" /> Slot Booked
                        </span>
                      ) : slot.passed ? (
                        <span className="mt-0.5 block text-[10px] text-white/35">Time Passed</span>
                      ) : (
                        <span
                          className={`mt-0.5 block text-[10px] ${
                            isSelected ? 'text-[#24152F]/80 font-semibold' : 'text-emerald-300/85'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Available'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* STEP 5: PATIENT DETAILS */}
      <div className="space-y-4 pt-4 border-t border-[#D4AF37]/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-nav tracking-[0.14em] uppercase text-[#E7D3A1] font-semibold">
            <span className="w-5 h-5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[11px] text-[#FFFCF5]">
              5
            </span>
            Patient Details &amp; Cashfree Checkout
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
              feeInfo.isFollowUp
                ? 'bg-emerald-400/18 border-emerald-300/40 text-emerald-200'
                : 'bg-[#D4AF37]/18 border-[#D4AF37]/45 text-[#E7D3A1]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            {feeInfo.isFollowUp
              ? `Followup Appointment Rate Applied — ₹${feeInfo.feeAmount}`
              : consultationMode === 'in-person'
              ? 'First-Time In-Person Consultation — ₹1,500'
              : 'First-Time Video Consultation — ₹1,000'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              Full Name *
            </span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              Phone Number *
            </span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              Email Address *
            </span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              PIN / Zip Code *
            </span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              required
              value={pinCode}
              onChange={(e) => setPinCode(e.target.value)}
              placeholder="400053"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input font-numeric"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              City *
            </span>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Mumbai / City"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              State *
            </span>
            <input
              type="text"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              placeholder="Maharashtra"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              Date of Birth (DD/MM/YYYY) *
            </span>
            <input
              type="text"
              inputMode="numeric"
              required
              maxLength={10}
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(formatTypedDobInput(e.target.value))}
              placeholder="DD/MM/YYYY (e.g. 15/08/1995)"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>

          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-xs font-nav tracking-[0.06em] uppercase text-[#E8DFD0]">
              Optional Health Note
            </span>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Brief reason for visit or preferred focus (your physician will review in confidence)."
              className="w-full px-3.5 py-2.5 rounded-xl plum-input"
            />
          </label>
        </div>

        {/* Coupon Code & Available Offers */}
        <div className="rounded-2xl bg-white/5 border border-white/12 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void validateConsultationCoupon(couponInput, feeInfo.feeAmount);
                }
              }}
              placeholder="Coupon code (optional)"
              aria-label="Consultation coupon code"
              className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl plum-input text-sm uppercase"
            />
            {appliedCoupon ? (
              <button
                type="button"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput('');
                  setCouponError(null);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl border border-[#D4AF37]/45 text-[#E7D3A1] hover:bg-white/10 text-xs font-nav uppercase tracking-[0.1em] font-semibold shrink-0"
              >
                Remove
              </button>
            ) : (
              <button
                type="button"
                disabled={validatingCoupon || !couponInput.trim()}
                onClick={() => void validateConsultationCoupon(couponInput, feeInfo.feeAmount)}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#E7D3A1] hover:bg-[#D4AF37]/30 text-xs font-nav uppercase tracking-[0.1em] font-semibold shrink-0 disabled:opacity-45"
              >
                {validatingCoupon ? 'Checking...' : 'Apply'}
              </button>
            )}
          </div>

          {couponError && <p className="text-xs text-rose-300">{couponError}</p>}
          {appliedCoupon && (
            <p className="text-xs text-emerald-300 font-medium">
              Coupon {appliedCoupon.code} applied (−₹
              {appliedCoupon.discountAmount.toLocaleString('en-IN')}).
            </p>
          )}

          {activeCoupons.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-nav uppercase tracking-[0.16em] text-[#E7D3A1] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#D4AF37]" />
                Available Offers
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeCoupons.map((c) => {
                  const isApplied = appliedCoupon?.code.toUpperCase() === c.code.toUpperCase();
                  const meetsMin = feeInfo.feeAmount >= c.minSubtotal;
                  const remaining = Math.max(0, Math.ceil(c.minSubtotal - feeInfo.feeAmount));
                  const discountLabel =
                    c.type === 'percent' ? `${c.value}% OFF` : `₹${c.value.toLocaleString('en-IN')} OFF`;
                  const conditionLabel =
                    c.minSubtotal > 0
                      ? `Min. fee ₹${c.minSubtotal.toLocaleString('en-IN')}`
                      : 'No minimum fee';

                  return (
                    <div
                      key={c.code}
                      className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2.5 ${
                        isApplied
                          ? 'border-emerald-400/50 bg-emerald-500/12'
                          : meetsMin
                          ? 'border-[#D4AF37]/40 bg-white/8'
                          : 'border-white/12 bg-white/4'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold tracking-wider text-[#FFFCF5] bg-[#D4AF37]/20 px-2 py-0.5 rounded border border-[#D4AF37]/35">
                            {c.code}
                          </span>
                          <span className="text-xs font-semibold text-[#E7D3A1]">{discountLabel}</span>
                        </div>
                        <p className="text-[11px] text-[#E8DFD0]/75 mt-1">
                          {meetsMin
                            ? conditionLabel
                            : `Requires ${conditionLabel.toLowerCase()} (short by ₹${remaining.toLocaleString('en-IN')})`}
                        </p>
                      </div>
                      {isApplied ? (
                        <span className="text-[11px] font-nav uppercase tracking-[0.08em] font-semibold text-emerald-300 shrink-0">
                          Applied
                        </span>
                      ) : meetsMin ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCouponInput(c.code);
                            void validateConsultationCoupon(c.code, feeInfo.feeAmount);
                          }}
                          className="min-h-[32px] px-3 rounded-full bg-[#D4AF37] text-[#24152F] hover:bg-[#E7D3A1] text-[11px] font-nav uppercase tracking-[0.08em] font-bold shrink-0 transition"
                        >
                          Apply
                        </button>
                      ) : (
                        <span className="text-[10px] font-nav uppercase tracking-[0.06em] text-[#E8DFD0]/60 shrink-0">
                          Min ₹{c.minSubtotal.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white/6 border border-[#D4AF37]/25 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs text-[#E8DFD0]/90">
            <p className="font-semibold text-[#FFFCF5]">
              {feeInfo.label} · {selectedDoctor.name}
            </p>
            <p>
              {formatReadableDate(selectedDate)} ·{' '}
              {selectedTimeSlot ? (
                <span className="text-[#E7D3A1] font-semibold">{selectedTimeSlot}</span>
              ) : (
                <span className="text-rose-200">Select a time slot above</span>
              )}
            </p>
            {consultationDiscount > 0 && (
              <p className="text-[11px] text-emerald-300 font-medium">
                Fee ₹{feeInfo.feeAmount.toLocaleString('en-IN')} − Coupon ({appliedCoupon?.code}) ₹
                {consultationDiscount.toLocaleString('en-IN')}
              </p>
            )}
            <p className="text-[11px] text-[#B9A5CA]">
              Slot stays reserved until appointment time · confirmation sent to
              atmiyaayurveda@gmail.com
            </p>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="text-[10px] font-nav uppercase tracking-widest text-[#E7D3A1] block">
              Total Payable
            </span>
            <span className="text-2xl font-bold font-numeric text-[#FFFCF5]">
              ₹{payableFee.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1 w-5 h-5 accent-[#D4AF37] shrink-0"
          />
          <span className="text-xs text-[#E8DFD0]/85 leading-relaxed">
            I consent to Atmiya Ayurveda booking this appointment and contacting me by email or
            phone. Booked time slots remain reserved until the appointment time unless cancelled or
            rescheduled by the clinic.
          </span>
        </label>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto sm:flex-1 min-h-[52px] px-6 py-3.5 rounded-full bg-[#D4AF37] text-[#24152F] hover:bg-[#E7D3A1] text-xs sm:text-sm font-nav tracking-[0.1em] uppercase font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-55 cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            {submitting
              ? 'Generating Cashfree Payment...'
              : `Book Appointment & Pay ₹${payableFee.toLocaleString('en-IN')} with Cashfree`}
          </button>

          {error && (
            <div
              role="alert"
              className="sm:max-w-md px-4 py-2.5 rounded-2xl bg-[#C82B52]/25 border border-[#F29BB2]/45 text-xs sm:text-sm text-[#FFE4EC]"
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </form>
  );
};
