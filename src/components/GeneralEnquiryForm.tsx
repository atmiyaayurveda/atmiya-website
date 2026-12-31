import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { buildApiHeaders } from '../utils/cookies.ts';

const ENQUIRY_TOPICS = [
  'General Wellness Enquiry',
  'Herbal Formulation Guidance',
  'Clinic Visit & Appointment Enquiry',
  'Order & Shipping Support',
] as const;

export const GeneralEnquiryForm: React.FC = () => {
  const { customerUser, customerToken, showToast } = useStore();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [topic, setTopic] = useState<string>(ENQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (!customerUser) return;
    setFullName((prev) => prev || customerUser.name || '');
    setEmail((prev) => prev || customerUser.email || '');
    setPhone((prev) => prev || customerUser.phone || '');
    const defaultCity = customerUser.addresses?.[0]?.city;
    if (defaultCity) setCity((prev) => prev || defaultCity);
  }, [customerUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const missing: string[] = [];
    if (!fullName.trim()) missing.push('Full Name');
    if (!phone.trim()) missing.push('Phone Number');
    if (!email.trim()) missing.push('Email Address');
    if (!message.trim()) missing.push('Message');
    if (!consent) missing.push('Consent checkbox');

    if (missing.length > 0) {
      setError(`Missing: ${missing.join(', ')}.`);
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/enquiries', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          topic,
          message: message.trim(),
          consent,
          website,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        enquiry?: { reference?: string };
      };
      if (!resp.ok || !data.enquiry?.reference) {
        setError(data.error || 'Could not submit enquiry. Please review your details.');
        return;
      }
      setSubmittedRef(data.enquiry.reference);
      setMessage('');
      showToast('Your enquiry has been sent to Atmiya Ayurveda.');
    } catch {
      setError('Network error while sending your enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="ivory-card rounded-[28px] p-7 sm:p-10 space-y-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E8EBDC] border border-[#A3AE7E] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-6 h-6 text-[#6B7A45] form-check-draw" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#6B7A45] font-semibold">
              Enquiry Received
            </p>
            <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1520] mt-1">
              Thank You for Writing to Us
            </h3>
            <p className="text-sm text-[#4B404F] mt-2 leading-relaxed">
              Your enquiry reference is{' '}
              <span className="font-numeric font-semibold text-[#7D5B1C]">{submittedRef}</span>.
              Our clinic team will review your message and respond thoughtfully.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSubmittedRef(null)}
          className="min-h-[44px] px-6 py-2.5 rounded-full ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold transition-colors"
        >
          Send Another Enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="ivory-card rounded-[24px] p-6 sm:p-8 space-y-6"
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
      <div className="border-b border-[rgba(29,21,32,0.10)] pb-5">
        <p className="text-xs font-nav font-semibold tracking-[0.08em] text-[#7D5B1C]">
          General Enquiry
        </p>
        <h3 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1D1520] mt-1">
          Send us a message
        </h3>
        <p className="text-xs sm:text-sm text-[#4B404F] mt-1.5">
          Questions about formulations, clinic hours, or personalised care? Write to our Andheri
          West clinic directly.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            Full name *
          </span>
          <input
            type="text"
            required
            aria-invalid={Boolean(error && !fullName.trim())}
            aria-describedby={error && !fullName.trim() ? 'enquiry-form-error' : undefined}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ivory-input"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            Phone number *
          </span>
          <input
            type="tel"
            required
            aria-invalid={Boolean(error && !phone.trim())}
            aria-describedby={error && !phone.trim() ? 'enquiry-form-error' : undefined}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ivory-input"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            Email address *
          </span>
          <input
            type="email"
            required
            aria-invalid={Boolean(error && !email.trim())}
            aria-describedby={error && !email.trim() ? 'enquiry-form-error' : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ivory-input"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            City (optional)
          </span>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Mumbai / City"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ivory-input"
          />
        </label>

        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            Enquiry topic
          </span>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl ivory-input"
          >
            {ENQUIRY_TOPICS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 sm:col-span-2">
          <span className="text-xs font-nav font-medium text-[#4B404F]">
            Your message *
          </span>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your question or how our clinic team can assist you"
            className="w-full px-3.5 py-2.5 rounded-xl ivory-input"
          />
        </label>
      </div>

      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 w-4 h-4 accent-[#6B7A45] shrink-0"
        />
        <span className="text-xs text-[#4B404F] leading-relaxed">
          I consent to Atmiya Ayurveda receiving this enquiry and responding via email or phone.
        </span>
      </label>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="w-full sm:w-auto sm:min-w-[230px] shrink-0 min-h-[48px] px-6 py-3 rounded-full plum-pill-btn text-xs sm:text-sm font-nav font-semibold flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
        >
          <Send className="w-4 h-4" strokeWidth={1.5} />
          {submitting ? 'Sending enquiry...' : 'Submit general enquiry'}
        </button>

        {error && (
          <div
            id="enquiry-form-error"
            role="alert"
            className="flex-1 px-4 py-2.5 rounded-xl bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs sm:text-sm text-[#991B1B]"
          >
            {error}
          </div>
        )}
      </div>
    </form>
  );
};
