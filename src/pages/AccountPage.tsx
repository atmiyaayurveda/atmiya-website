import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MapPin,
  Package,
  Plus,
  Stethoscope,
  Trash2,
  Truck,
  Video,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { auth, googleProvider } from '../firebase.ts';
import { safeJson } from '../utils/api.ts';
import {
  fetchCustomerOwnConsultationsFromFirestore,
  fetchCustomerOwnOrdersFromFirestore,
  saveCustomerToFirestore,
} from '../services/firestoreSync.ts';
import type { ConsultationEnquiry, CustomerUser, OrderRecord, SavedAssessmentResult } from '../types.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { buildApiHeaders } from '../utils/cookies.ts';
import { downloadAssessmentPdf } from '../utils/assessmentPdf.ts';

export const AccountPage: React.FC = () => {
  const {
    products,
    wishlist,
    authReady,
    customerToken,
    customerUser,
    setCustomerSession,
    logoutCustomer,
    staffSession,
    logoutStaff,
    setStaffSession,
    navigate,
    showToast,
  } = useStore();

  const initialTab = new URLSearchParams(window.location.search).get('tab') || 'profile';
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset' | 'reset-password'>('login');
  const [resetTokenParam, setResetTokenParam] = useState<string | null>(null);
  const [resetEmailLocked, setResetEmailLocked] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [tab, setTab] = useState<'profile' | 'appointments' | 'assessments' | 'addresses' | 'wishlist' | 'orders' | 'track'>(
    initialTab === 'wishlist'
      ? 'wishlist'
      : initialTab === 'appointments'
      ? 'appointments'
      : initialTab === 'assessments'
      ? 'assessments'
      : initialTab === 'orders'
      ? 'orders'
      : 'profile',
  );

  // Auth form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [genderMenuOpen, setGenderMenuOpen] = useState(false);
  const genderMenuRef = useRef<HTMLDivElement>(null);
  const [dob, setDob] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState('');
  const [resetOtpSent, setResetOtpSent] = useState(() => {
    try {
      return Boolean(window.sessionStorage.getItem('atmiya_reset_otp_email'));
    } catch {
      return false;
    }
  });
  const [resetOtp, setResetOtp] = useState('');
  const [resetOtpVerified, setResetOtpVerified] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | { message: string; resetUrl?: string; emailSent?: boolean } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Profile, Orders, Appointments & Assessments
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [appointments, setAppointments] = useState<ConsultationEnquiry[]>([]);
  const [assessmentResults, setAssessmentResults] = useState<SavedAssessmentResult[]>([]);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [profileSavedOk, setProfileSavedOk] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  // New Address
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrHouse, setAddrHouse] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Maharashtra');

  // Guest Order Tracking
  const [trackRef, setTrackRef] = useState('');
  const [trackContact, setTrackContact] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Partial<OrderRecord> | null>(null);
  const [trackedCourier, setTrackedCourier] = useState<{
    currentStatus?: string;
    shiprocketOrderId?: number | string;
    shipmentId?: number | string;
    courierName?: string;
    awbCode?: string;
    etd?: string;
    trackUrl?: string;
    activities: Array<{ date: string; activity: string; location: string }>;
  } | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackErr, setTrackErr] = useState<string | null>(null);

  // Logged-in Change/Set Password form
  const [profileCurrPw, setProfileCurrPw] = useState('');
  const [profileNewPw, setProfileNewPw] = useState('');
  const [profileConfirmPw, setProfileConfirmPw] = useState('');
  const [showProfileCurrPw, setShowProfileCurrPw] = useState(false);
  const [showProfileNewPw, setShowProfileNewPw] = useState(false);
  const [pwUpdating, setPwUpdating] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!genderMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (genderMenuRef.current && !genderMenuRef.current.contains(e.target as Node)) {
        setGenderMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGenderMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [genderMenuOpen]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('reset_token');
    const emailParam = params.get('email');
    if (token) {
      setResetTokenParam(token);
      if (emailParam) {
        setEmail(emailParam);
        setResetEmailLocked(true);
      } else {
        setResetEmailLocked(false);
      }
      setAuthMode('reset-password');
      setTab('profile');
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const token = params.get('reset_token');
      const emailParam = params.get('email');
      if (token) {
        setResetTokenParam(token);
        if (emailParam) {
          setEmail(emailParam);
          setResetEmailLocked(true);
        } else {
          setResetEmailLocked(false);
        }
        setAuthMode('reset-password');
        setTab('profile');
        return;
      }
      const next = params.get('tab');
      if (next === 'wishlist') setTab('wishlist');
      else if (next === 'appointments') setTab('appointments');
      else if (next === 'assessments') setTab('assessments');
      else if (next === 'orders') setTab('orders');
      else if (!next) setTab('profile');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const isCustomerSignedIn = Boolean(customerToken || customerUser);

  useEffect(() => {
    if (!isCustomerSignedIn) {
      setOrders([]);
      setAppointments([]);
      setAssessmentResults([]);
      return;
    }
    fetch('/api/account/me', {
      credentials: 'same-origin',
      headers: buildApiHeaders(customerToken),
    })
      .then(async (r) => {
        if (r.status === 401) {
          setCustomerSession(null, null);
          return null;
        }
        return safeJson<{
          user?: CustomerUser;
          orders?: OrderRecord[];
          enquiries?: ConsultationEnquiry[];
          assessmentResults?: SavedAssessmentResult[];
        } | null>(r, null);
      })
      .then(async (d) => {
        if (d?.user) {
          setCustomerSession(customerToken, d.user);
          setEditName(d.user.name);
          setEditEmail(d.user.email || '');
          setEditPhone(d.user.phone);
          let mergedOrders: OrderRecord[] = d.orders || [];
          let mergedEnquiries: ConsultationEnquiry[] = d.enquiries || [];
          if (auth.currentUser && auth.currentUser.uid === d.user.id && auth.currentUser.emailVerified) {
            try {
              const [cloudOrders, cloudEnquiries] = await Promise.all([
                fetchCustomerOwnOrdersFromFirestore(auth.currentUser.uid).catch(() => []),
                fetchCustomerOwnConsultationsFromFirestore(auth.currentUser.uid).catch(() => []),
              ]);
              if (cloudOrders.length > 0) {
                const map = new Map(mergedOrders.map((o) => [o.id, o]));
                for (const co of cloudOrders) map.set(co.id, co);
                mergedOrders = Array.from(map.values()).sort(
                  (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                );
              }
              if (cloudEnquiries.length > 0) {
                const enqMap = new Map(mergedEnquiries.map((e) => [e.id, e]));
                for (const ce of cloudEnquiries) {
                  if (!enqMap.has(ce.id)) enqMap.set(ce.id, ce);
                }
                mergedEnquiries = Array.from(enqMap.values()).sort(
                  (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                );
              }
            } catch {
              // fallback to server records
            }
          }
          setOrders(mergedOrders);
          setAppointments(mergedEnquiries);
          setAssessmentResults(Array.isArray(d.assessmentResults) ? d.assessmentResults : []);
        }
      })
      .catch(() => {});
  }, [customerToken, isCustomerSignedIn, setCustomerSession]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthMsg(null);

    if (authMode === 'reset-password') {
      const missing: string[] = [];
      if (!newPassword) missing.push('New Password');
      if (!confirmPassword) missing.push('Confirm New Password');
      if (missing.length > 0) {
        setAuthError(`Missing: ${missing.join(', ')}.`);
        return;
      }
      if (!resetTokenParam) {
        setAuthError('Password reset token is missing. Please use the link sent to your email.');
        return;
      }
      if (
        newPassword.length < 8 ||
        !/[A-Z]/.test(newPassword) ||
        !/[a-z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9\s]/.test(newPassword)
      ) {
        setAuthError(
          'Password must be 8+ characters and include uppercase, lowercase, a number, and a special character.',
        );
        return;
      }
      if (confirmPassword && newPassword !== confirmPassword) {
        setAuthError('Passwords do not match. Please ensure both fields are identical.');
        return;
      }
      setIsSubmittingAuth(true);
      try {
        const resp = await fetch('/api/auth/reset-password', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ email, token: resetTokenParam, newPassword }),
        });
        const data = await safeJson<{
          error?: string;
          message?: string;
          role?: string;
          token?: string;
          user?: any;
          staffSession?: any;
        }>(resp);
        if (!resp.ok) {
          setAuthError(data.error || 'Could not reset password. Please request a new reset link.');
        } else {
          showToast(data.message || 'Password successfully updated.');
          setResetTokenParam(null);
          setResetEmailLocked(false);
          setPassword('');
          setNewPassword('');
          setConfirmPassword('');
          window.history.replaceState({}, '', '/account');

          if ((data.role === 'admin' || data.role === 'manager') && data.staffSession) {
            setStaffSession(data.token || null, data.staffSession);
            navigate('/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114');
            return;
          }
          if (data.token && data.user) {
            setCustomerSession(data.token, data.user);
            navigate('/');
            return;
          }
          setAuthMode('login');
        }
      } catch {
        setAuthError('Unable to connect to server. Please check your internet connection.');
      } finally {
        setIsSubmittingAuth(false);
      }
      return;
    }

    if (authMode === 'reset') {
      if (!email.trim()) {
        setAuthError('Please enter the email address registered with your account.');
        return;
      }

      if (!resetOtpSent) {
        setIsSubmittingAuth(true);
        try {
          const resp = await fetch('/api/auth/request-reset', {
            method: 'POST',
            credentials: 'same-origin',
            headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              email: email.trim(),
              clientOrigin: window.location.origin,
            }),
          });
          const data = await safeJson<{ ok?: boolean; message?: string; error?: string }>(resp);
          if (!resp.ok) {
            setAuthError(data.error || 'Unable to send password reset OTP.');
          } else {
            setResetOtpSent(true);
            try {
              window.sessionStorage.setItem('atmiya_reset_otp_email', email.trim());
            } catch {
              // ignore storage errors
            }
            setAuthMsg({
              message:
                data.message ||
                'A 6-digit verification OTP has been sent to your email address.',
            });
          }
        } catch {
          setAuthError('Unable to send password reset request. Please check your connection.');
        } finally {
          setIsSubmittingAuth(false);
        }
        return;
      }

      const cleanOtp = resetOtp.trim();
      if (!/^\d{6}$/.test(cleanOtp)) {
        setAuthError('Please enter the 6-digit OTP sent to your email.');
        return;
      }

      if (!resetOtpVerified) {
        setIsSubmittingAuth(true);
        try {
          const resp = await fetch('/api/auth/verify-reset-otp', {
            method: 'POST',
            credentials: 'same-origin',
            headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ email: email.trim(), otp: cleanOtp }),
          });
          const data = await safeJson<{ ok?: boolean; verified?: boolean; message?: string; error?: string }>(resp);
          if (!resp.ok || !data.verified) {
            setAuthError(data.error || 'Invalid or expired OTP. Please try again.');
          } else {
            setResetOtpVerified(true);
            setAuthMsg({ message: data.message || 'OTP verified. Please set your new password.' });
          }
        } catch {
          setAuthError('Unable to verify OTP. Please check your internet connection.');
        } finally {
          setIsSubmittingAuth(false);
        }
        return;
      }

      if (
        newPassword.length < 8 ||
        !/[A-Z]/.test(newPassword) ||
        !/[a-z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^A-Za-z0-9\s]/.test(newPassword)
      ) {
        setAuthError(
          'Password must be 8+ characters and include uppercase, lowercase, a number, and a special character.',
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        setAuthError('Passwords do not match. Please ensure both fields are identical.');
        return;
      }

      setIsSubmittingAuth(true);
      try {
        const resp = await fetch('/api/auth/reset-password', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ email: email.trim(), otp: cleanOtp, newPassword }),
        });
        const data = await safeJson<{
          error?: string;
          message?: string;
          role?: string;
          token?: string;
          user?: any;
          staffSession?: any;
        }>(resp);
        if (!resp.ok) {
          setAuthError(data.error || 'Invalid or expired OTP. Please try again.');
        } else {
          showToast(data.message || 'Password successfully updated.');
          setResetOtpSent(false);
          setResetOtpVerified(false);
          try {
            window.sessionStorage.removeItem('atmiya_reset_otp_email');
          } catch {
            // ignore storage errors
          }
          setResetOtp('');
          setPassword('');
          setNewPassword('');
          setConfirmPassword('');
          if (data.token && data.user) {
            setCustomerSession(data.token, data.user);
            navigate('/');
            return;
          }
          setAuthMode('login');
        }
      } catch {
        setAuthError('Unable to connect to server. Please check your internet connection.');
      } finally {
        setIsSubmittingAuth(false);
      }
      return;
    }

    if (authMode === 'register') {
      const missing: string[] = [];
      if (!name.trim()) missing.push('Full Name');
      if (!phone.trim()) missing.push('Phone');
      if (!gender.trim()) missing.push('Gender');
      if (!dob.trim()) missing.push('Date of Birth');
      if (!email.trim()) missing.push('Account Email');
      if (!password) missing.push('Password');
      if (missing.length > 0) {
        setAuthError(`Missing: ${missing.join(', ')}.`);
        return;
      }
    } else if (authMode === 'login') {
      const missing: string[] = [];
      if (!email.trim()) missing.push('Email');
      if (!password) missing.push('Password');
      if (missing.length > 0) {
        setAuthError(`Missing: ${missing.join(', ')}.`);
        return;
      }
    }

    const endpoint = authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    setIsSubmittingAuth(true);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(
          authMode === 'register'
            ? { name, email, phone, gender, dob, password, website }
            : { identifier: email, password },
        ),
      });
      const data = await safeJson<{
        error?: string;
        role?: string;
        token?: string;
        user?: any;
        staffSession?: any;
      }>(resp);
      if (!resp.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }

      if ((data.role === 'admin' || data.role === 'manager') && data.staffSession) {
        setStaffSession(data.token || null, data.staffSession);
        showToast(`Signed in as ${data.staffSession.name}.`);
        navigate('/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114');
        return;
      }

      setCustomerSession(data.token || null, data.user);
      showToast(`Welcome, ${data.user.name}.`);
      navigate('/');
    } catch {
      setAuthError('Authentication failed due to connection error.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleGoogleCustomerAuth = async () => {
    setAuthError(null);
    setAuthMsg(null);
    setIsSubmittingAuth(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const idToken = await cred.user.getIdToken();
      const resp = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ idToken, mode: 'customer' }),
      });
      const data = await safeJson<{ error?: string; token?: string; user?: any }>(resp);
      if (!resp.ok || !data.user) {
        setAuthError(data.error || 'Could not complete Google sign-in.');
        return;
      }
      if (cred.user.emailVerified) {
        await saveCustomerToFirestore(data.user, 'google').catch((err) => {
          console.warn('Google customer profile cloud sync warning:', err);
        });
      }
      try {
        window.localStorage.setItem('atmiya_cust_fb', '1');
      } catch {
        // ignore storage errors
      }
      setCustomerSession(data.token || null, data.user);
      showToast(`Signed in as ${data.user.name}.`);
      navigate('/');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken && !customerUser) return;
    const resp = await fetch('/api/account/profile', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        name: editName,
        phone: editPhone,
        ...(!customerUser?.email && editEmail.trim() ? { email: editEmail.trim() } : {}),
      }),
    });
    const data = await safeJson<{ user?: any }>(resp, {});
    if (resp.ok && data.user) {
      if (auth.currentUser && auth.currentUser.uid === data.user.id && auth.currentUser.emailVerified) {
        await saveCustomerToFirestore(data.user, 'google').catch(() => {});
      }
      setCustomerSession(customerToken, data.user);
      setProfileSavedOk(true);
      setEditingProfile(false);
      showToast('Profile updated.');
    }
  };

  const handleUpdateAccountPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken && !customerUser) return;
    setPwFeedback(null);
    if (profileNewPw.length < 8) {
      setPwFeedback({ ok: false, message: 'New password must be at least 8 characters long.' });
      return;
    }
    if (profileNewPw !== profileConfirmPw) {
      setPwFeedback({ ok: false, message: 'New passwords do not match.' });
      return;
    }
    setPwUpdating(true);
    try {
      const resp = await fetch('/api/account/password', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          currentPassword: profileCurrPw || undefined,
          newPassword: profileNewPw,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setPwFeedback({ ok: false, message: data.error || 'Could not update account password.' });
        return;
      }
      if (data.user) {
        setCustomerSession(data.token || customerToken, data.user);
      }
      setProfileCurrPw('');
      setProfileNewPw('');
      setProfileConfirmPw('');
      setPwFeedback({ ok: true, message: data.message || 'Account password updated successfully.' });
      showToast('Account password updated.');
    } catch {
      setPwFeedback({ ok: false, message: 'Unable to update password due to a network error.' });
    } finally {
      setPwUpdating(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken && !customerUser) return;
    const resp = await fetch('/api/account/addresses', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        label: addrLabel,
        fullName: addrName,
        phone: addrPhone,
        houseNo: addrHouse,
        street: addrStreet,
        pinCode: addrPin,
        city: addrCity,
        state: addrState,
        country: 'India',
      }),
    });
    const data = await safeJson<{ user?: any }>(resp, {});
    if (resp.ok && data.user) {
      if (auth.currentUser && auth.currentUser.uid === data.user.id && auth.currentUser.emailVerified) {
        await saveCustomerToFirestore(data.user, 'google').catch(() => {});
      }
      setCustomerSession(customerToken, data.user);
      setAddrHouse('');
      setAddrStreet('');
      showToast('Delivery address saved.');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!customerToken && !customerUser) return;
    const resp = await fetch(`/api/account/addresses/${id}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: buildApiHeaders(customerToken),
    });
    const data = await safeJson<{ user?: any }>(resp, {});
    if (resp.ok && data.user) {
      if (auth.currentUser && auth.currentUser.uid === data.user.id && auth.currentUser.emailVerified) {
        await saveCustomerToFirestore(data.user, 'google').catch(() => {});
      }
      setCustomerSession(customerToken, data.user);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackErr(null);
    setTrackedOrder(null);
    setTrackedCourier(null);
    setTrackLoading(true);
    try {
      const resp = await fetch(
        `/api/orders/track?reference=${encodeURIComponent(trackRef.trim())}&contact=${encodeURIComponent(
          trackContact.trim(),
        )}`,
      );
      const data = await safeJson<{
        error?: string;
        order?: OrderRecord;
        tracking?: {
          currentStatus?: string;
          shiprocketOrderId?: number | string;
          shipmentId?: number | string;
          courierName?: string;
          awbCode?: string;
          etd?: string;
          trackUrl?: string;
          activities: Array<{ date: string; activity: string; location: string }>;
        } | null;
      }>(resp);
      if (!resp.ok) {
        setTrackErr(data.error || 'No order found.');
      } else {
        setTrackedOrder(data.order || null);
        setTrackedCourier(data.tracking || null);
      }
    } finally {
      setTrackLoading(false);
    }
  };

  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  const eligibleForFollowupDiscount = appointments.some(
    (a) =>
      a.status !== 'Cancelled' &&
      a.status !== 'Closed' &&
      a.status !== 'Payment Failed' &&
      a.paymentStatus !== 'failed' &&
      (a.paymentStatus === 'paid' ||
        a.status === 'Confirmed (Slot Booked)' ||
        a.status === 'Scheduled by Clinic' ||
        a.status === 'Completed' ||
        a.status === 'Enquiry Received (Pending Clinic Review)'),
  );

  const formatApptDate = (ymd?: string) => {
    if (!ymd) return 'Flexible Date';
    const [y, m, d] = ymd.split('-').map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const renderAppointmentCard = (appt: ConsultationEnquiry) => {
    const isCancelled =
      appt.status === 'Cancelled' || appt.status === 'Closed' || appt.status === 'Payment Failed';
    const isConfirmed =
      appt.status === 'Confirmed (Slot Booked)' ||
      appt.status === 'Scheduled by Clinic' ||
      appt.status === 'Completed' ||
      appt.paymentStatus === 'paid';

    return (
      <div key={appt.id} className="bg-white/[0.05] rounded-2xl p-5 space-y-3 border border-white/15">
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-white/15">
          <div>
            <p className="font-semibold text-[#FFFFFF] text-sm flex items-center gap-2">
              {appt.consultationMode === 'video' ? (
                <Video className="w-4 h-4 text-[#D4AF37]" />
              ) : (
                <Stethoscope className="w-4 h-4 text-[#D4AF37]" />
              )}
              {appt.consultationType}
            </p>
            <p className="text-[11px] font-numeric text-[#D6D1E0] mt-0.5">
              Ref: {appt.reference} · Booked{' '}
              {new Date(appt.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-nav font-semibold ${
              isCancelled
                ? 'bg-[#C82B52]/20 border border-[#C82B52]/50 text-[#FFB3C6]'
                : isConfirmed
                ? 'bg-emerald-500/15 border border-emerald-400/45 text-emerald-300'
                : 'bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-[#FFE69A]'
            }`}
          >
            {appt.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#E2DFEB]">
          <p className="flex items-center gap-1.5">
            <Stethoscope className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>
              <strong className="text-[#FFFFFF]">Doctor:</strong>{' '}
              {appt.doctorName || 'Atmiya Ayurveda Physician'}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>
              <strong className="text-[#FFFFFF]">Date:</strong> {formatApptDate(appt.preferredDate)}
            </span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>
              <strong className="text-[#FFFFFF]">Time Slot:</strong> {appt.timeSlot || 'Flexible'} (IST)
            </span>
          </p>
          <p>
            <strong className="text-[#FFFFFF]">Fee &amp; Payment:</strong>{' '}
            {typeof appt.feeAmount === 'number'
              ? `₹${appt.feeAmount.toLocaleString('en-IN')}`
              : 'Clinic Rate'}{' '}
            ·{' '}
            <span className="uppercase text-[#E7D3A1] font-semibold">
              {appt.paymentStatus || 'pending'}
            </span>
          </p>
          <p className="sm:col-span-2 text-[#D6D1E0]">
            <strong className="text-[#FFFFFF]">Patient:</strong> {appt.fullName} · {appt.phone}
            {appt.city ? ` · ${appt.city}` : ''}
          </p>
        </div>

        {appt.message && (
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/15 text-xs text-[#E2DFEB]">
            <span className="text-[10px] font-nav uppercase tracking-[0.08em] text-[#E7D3A1] font-semibold block mb-0.5">
              Health Concern Note
            </span>
            &quot;{appt.message}&quot;
          </div>
        )}

        {isConfirmed && !isCancelled && appt.status !== 'Completed' && (
          <p className="text-[11px] text-emerald-300 flex items-center gap-1.5 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            Your slot is reserved until your appointment time (reopens only if cancelled or
            rescheduled by clinic).
          </p>
        )}
      </div>
    );
  };

  if (!authReady && !customerUser && !staffSession) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-36 pb-20 text-center min-h-screen px-5">
        <div className="max-w-md mx-auto obsidian-glass rounded-[28px] p-10">
          <p className="font-editorial text-2xl text-[#FFFFFF]">Restoring Your Session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 sm:pt-32 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="pb-6 border-b border-white/15 flex flex-col items-center text-center gap-4">
          <div>
            <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
              Personal Care Portal
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
              {customerUser ? customerUser.name : 'Account & Orders'}
            </h1>
          </div>

          {customerUser && (
            <button
              type="button"
              onClick={async () => {
                await logoutCustomer();
                showToast('Signed out.');
              }}
              className="min-h-[44px] px-5 py-2 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          )}
        </div>

        {/* Account Navigation Tabs */}
        <div className="flex flex-wrap justify-center gap-2">
          {[
            ['profile', customerUser ? 'Profile' : 'Sign In / Register'],
            ['wishlist', `Wishlist (${wishlistProducts.length})`],
            ['track', 'Track an Order'],
            ...(customerUser
              ? [
                  ['appointments', `Appointments (${appointments.length})`],
                  ['assessments', `Assessment Results (${assessmentResults.length})`],
                  ['addresses', `Addresses (${customerUser.addresses.length})`],
                  ['orders', `Order History (${orders.length})`],
                ]
              : []),
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key as typeof tab)}
              className={`min-h-[42px] px-5 py-2 text-xs font-nav font-semibold transition-[border-color,background-color,transform] duration-200 whitespace-nowrap ${
                tab === key ? 'plum-pill-btn' : 'ivory-pill-btn'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {staffSession && (
          <div className="max-w-2xl mx-auto obsidian-glass rounded-[28px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#D4AF37] font-semibold">
                {staffSession.role === 'admin'
                  ? 'Administrator Session Active'
                  : 'Manager Session Active'}
              </p>
              <p className="text-sm text-[#FFFFFF] font-medium">
                Signed in as {staffSession.name} ({staffSession.identifier})
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114')}
                className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold"
              >
                Open {staffSession.role === 'admin' ? 'Admin' : 'Manager'} Panel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await logoutStaff();
                  showToast('Staff session locked.');
                }}
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold"
              >
                Sign Out Staff
              </button>
            </div>
          </div>
        )}

        {/* Reset Password Form when token is present in URL */}
        {resetTokenParam && (
          <div className="max-w-lg mx-auto obsidian-glass rounded-[28px] p-7 sm:p-10 space-y-6">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                <span className="font-nav font-semibold text-xs tracking-[0.1em] uppercase text-[#FFFFFF]">
                  Set New Password
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetTokenParam(null);
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthMsg(null);
                  window.history.replaceState({}, '', '/account');
                }}
                className="text-xs text-[#E7D3A1] hover:text-[#FFFFFF] underline"
              >
                Back to Sign In
              </button>
            </div>

            <p className="text-xs text-[#D6D1E0] leading-relaxed">
              Enter and confirm your new password below. Once set, your new password will take
              effect immediately and sign you into your account.
            </p>

            <form onSubmit={handleAuth} noValidate className="space-y-4">
              <label className="block space-y-1">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Account Email
                </span>
                <input
                  type="email"
                  disabled={resetEmailLocked}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional if using your email reset link"
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input ${
                    resetEmailLocked ? 'opacity-75 font-medium' : ''
                  }`}
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  New Password (min 8 characters)
                </span>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter at least 8 characters"
                    className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl ivory-input"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowNewPassword((v) => !v);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                    aria-label="Toggle password visibility"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Confirm New Password
                </span>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl ivory-input"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowConfirmPassword((v) => !v);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                    aria-label="Toggle password visibility"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </label>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="w-full sm:w-auto sm:flex-1 min-h-[46px] plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold disabled:opacity-50"
                >
                  {isSubmittingAuth ? 'Updating Password...' : 'Update Password & Sign In'}
                </button>
                {authError && (
                  <p
                    id="account-auth-error"
                    role="alert"
                    className="sm:max-w-xs px-3.5 py-2.5 rounded-xl bg-[#C82B52]/20 border border-[#C82B52]/50 text-xs text-[#FFB3C6]"
                  >
                    {authError}
                  </p>
                )}
              </div>
            </form>
          </div>
        )}

        {/* Regular Auth Panel */}
        {!resetTokenParam && tab === 'profile' && !customerUser && (
          <div className="max-w-lg mx-auto obsidian-glass rounded-[28px] p-7 sm:p-10 space-y-6">
            <div className="flex gap-5 border-b border-white/15 pb-3 text-xs font-nav tracking-[0.1em] uppercase">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                  setAuthMsg(null);
                }}
                className={
                  authMode === 'login'
                    ? 'font-bold text-[#E7D3A1]'
                    : 'text-[#D6D1E0]/75 hover:text-[#FFFFFF]'
                }
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                  setAuthMsg(null);
                }}
                className={
                  authMode === 'register'
                    ? 'font-bold text-[#E7D3A1]'
                    : 'text-[#D6D1E0]/75 hover:text-[#FFFFFF]'
                }
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('reset');
                  setResetOtpSent(false);
                  setResetOtpVerified(false);
                  setResetOtp('');
                  setAuthError(null);
                  setAuthMsg(null);
                }}
                className={
                  authMode === 'reset'
                    ? 'font-bold text-[#E7D3A1]'
                    : 'text-[#D6D1E0]/75 hover:text-[#FFFFFF]'
                }
              >
                Reset Password
              </button>
            </div>

            {authMsg && (
              <div className="p-4 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-xs text-[#FFFFFF] space-y-1">
                <p className="font-semibold text-[#E7D3A1]">Password Reset Instructions Sent</p>
                <p className="leading-relaxed text-[#E2DFEB]">
                  {typeof authMsg === 'string' ? authMsg : authMsg.message}
                </p>
              </div>
            )}

            <form onSubmit={handleAuth} noValidate className="space-y-4">
              {authMode === 'register' && (
                <>
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      Full Name
                    </span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      Phone
                    </span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div ref={genderMenuRef} className="relative space-y-1">
                      <span className="block text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Gender *
                      </span>
                      <button
                        type="button"
                        aria-haspopup="listbox"
                        aria-expanded={genderMenuOpen}
                        onClick={() => setGenderMenuOpen((v) => !v)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input flex items-center justify-between gap-2 text-left text-sm"
                      >
                        <span className={gender ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]/60'}>
                          {gender || 'Select gender'}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#E7D3A1] shrink-0 transition-transform duration-200 ${
                            genderMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {genderMenuOpen && (
                        <div
                          role="listbox"
                          aria-label="Gender options"
                          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl p-1.5 border border-[#D4AF37]/45 bg-[#170C22]/96 backdrop-blur-2xl shadow-[0_24px_54px_-12px_rgba(0,0,0,0.94),inset_0_1px_1px_rgba(255,255,255,0.24)] space-y-1"
                        >
                          {['Female', 'Male', 'Other', 'Prefer not to say'].map((opt) => {
                            const selected = gender === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                onClick={() => {
                                  setGender(opt);
                                  setGenderMenuOpen(false);
                                }}
                                className={`w-full px-3.5 py-2.5 rounded-xl text-sm flex items-center justify-between transition-all ${
                                  selected
                                    ? 'bg-[#D4AF37] text-[#24152F] font-semibold shadow-[0_6px_16px_-4px_rgba(212,175,55,0.5)]'
                                    : 'text-[#FFFFFF] hover:bg-white/14'
                                }`}
                              >
                                <span>{opt}</span>
                                {selected && <Check className="w-4 h-4 text-[#24152F]" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <label className="block space-y-1">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Date of Birth *
                      </span>
                      <input
                        type="text"
                        required
                        placeholder="DD/MM/YYYY"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  {authMode === 'login' ? 'Email' : 'Account Email'}
                </span>
                <input
                  type="email"
                  required
                  aria-invalid={Boolean(authError)}
                  aria-describedby={authError ? 'account-auth-error' : undefined}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              {authMode !== 'reset' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      Password
                    </span>
                    {authMode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthMode('reset');
                          setAuthError(null);
                          setAuthMsg(null);
                        }}
                        className="text-[11px] text-[#E7D3A1] hover:text-[#FFFFFF] underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={authMode === 'register' ? 8 : 1}
                      maxLength={128}
                      aria-invalid={Boolean(authError)}
                      aria-describedby={authError ? 'account-auth-error' : undefined}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl ivory-input"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowPassword((v) => !v);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {authMode === 'register' && (
                    <p className="text-[11px] text-[#D6D1E0]/90 pt-0.5">
                      Use 8+ characters with uppercase, lowercase, a number, and a special character.
                    </p>
                  )}
                </div>
              )}

              {authMode === 'register' && (
                <>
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
                  <p className="text-[11px] text-[#D6D1E0] leading-relaxed">
                    By creating an account, you agree to our{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/terms')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Terms and Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/privacy-policy')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Privacy Policy
                    </button>
                    .
                  </p>
                </>
              )}

              {authMode === 'reset' && !resetOtpSent && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setResetOtpSent(true);
                      setAuthError(null);
                    }}
                    className="text-xs text-[#E7D3A1] hover:text-[#FFFFFF] underline"
                  >
                    Already have a 6-digit OTP? Enter OTP
                  </button>
                </div>
              )}

              {authMode === 'reset' && resetOtpSent && !resetOtpVerified && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      6-Digit Email OTP
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={resetOtp}
                      onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input tracking-[0.25em] font-numeric"
                    />
                  </label>
                  <div className="flex items-center justify-between text-xs">
                    <button
                      type="button"
                      disabled={isSubmittingAuth}
                      onClick={async () => {
                        setAuthError(null);
                        setIsSubmittingAuth(true);
                        try {
                          const r = await fetch('/api/auth/request-reset', {
                            method: 'POST',
                            credentials: 'same-origin',
                            headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
                            body: JSON.stringify({ email: email.trim() }),
                          });
                          const d = await safeJson<{ message?: string; error?: string }>(r);
                          if (!r.ok) setAuthError(d.error || 'Could not resend OTP.');
                          else setAuthMsg({ message: d.message || 'A new 6-digit OTP has been sent.' });
                        } finally {
                          setIsSubmittingAuth(false);
                        }
                      }}
                      className="text-[#E7D3A1] hover:text-[#FFFFFF] underline"
                    >
                      Resend OTP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetOtpSent(false);
                        setResetOtpVerified(false);
                        setResetOtp('');
                        try {
                          window.sessionStorage.removeItem('atmiya_reset_otp_email');
                        } catch {
                          // ignore storage errors
                        }
                        setAuthError(null);
                        setAuthMsg(null);
                      }}
                      className="text-[#D6D1E0] hover:text-[#FFFFFF] underline"
                    >
                      Change Email
                    </button>
                  </div>
                </div>
              )}

              {authMode === 'reset' && resetOtpSent && resetOtpVerified && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      New Password
                    </span>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl ivory-input"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#D6D1E0]/90 pt-0.5">
                      Use 8+ characters with uppercase, lowercase, a number, and a special character.
                    </p>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      Confirm New Password
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                    />
                  </label>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="w-full sm:w-auto sm:flex-1 min-h-[46px] plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold disabled:opacity-50"
                >
                  {isSubmittingAuth
                    ? 'Please wait...'
                    : authMode === 'login'
                    ? 'Sign In'
                    : authMode === 'register'
                    ? 'Create Account'
                    : !resetOtpSent
                    ? 'Send OTP to Email'
                    : !resetOtpVerified
                    ? 'Verify OTP'
                    : 'Update Password'}
                </button>
                {authError && (
                  <p
                    id="account-auth-error"
                    role="alert"
                    className="sm:max-w-[230px] px-3.5 py-2.5 rounded-xl bg-[#C82B52]/20 border border-[#C82B52]/50 text-xs text-[#FFB3C6]"
                  >
                    {authError}
                  </p>
                )}
              </div>
            </form>

            {authMode !== 'reset' && (
              <div className="pt-3 border-t border-white/15 space-y-2.5">
                <p className="text-[11px] text-center text-[#D6D1E0]">
                  Or continue with your Google account for permanent cloud profile &amp; order history
                </p>
                <button
                  type="button"
                  disabled={isSubmittingAuth}
                  onClick={handleGoogleCustomerAuth}
                  className="w-full min-h-[44px] px-4 py-2 ivory-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold inline-flex items-center justify-center gap-2.5 disabled:opacity-50"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.52 12.27c0-.82-.07-1.64-.22-2.43H12v4.61h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.8Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.94-2.93l-3.87-3c-1.07.72-2.45 1.14-4.07 1.14-3.13 0-5.78-2.11-6.73-4.96H1.27v3.11A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.27 14.25A7.21 7.21 0 0 1 4.9 12c0-.78.14-1.54.37-2.25V6.64H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.36l4-3.11Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.64l4 3.11C6.22 6.89 8.87 4.78 12 4.78Z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </div>
            )}
          </div>
        )}

        {!resetTokenParam && tab === 'profile' && customerUser && (
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* 1. Profile Details (View-first with Edit Profile toggle) */}
            <div className="obsidian-glass rounded-[28px] p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
                      Profile Details
                    </h2>
                    <p className="text-xs text-[#D6D1E0] mt-0.5">
                      Your personal account information.
                    </p>
                  </div>
                  {!editingProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(customerUser.name || '');
                        setEditEmail(customerUser.email || '');
                        setEditPhone(customerUser.phone || '');
                        setProfileSavedOk(false);
                        setEditingProfile(true);
                      }}
                      className="min-h-[38px] px-4 py-1.5 ivory-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold"
                    >
                      Edit Profile
                    </button>
                  )}
                </div>

                {!editingProfile ? (
                  <div className="divide-y divide-white/10 text-sm">
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Full Name
                      </span>
                      <span className="text-[#FFFFFF] font-medium text-right">
                        {customerUser.name || '—'}
                      </span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Email
                      </span>
                      <span className="text-[#D6D1E0] text-right break-all">
                        {customerUser.email || '—'}
                      </span>
                    </div>
                    <div className="py-3 flex items-center justify-between gap-4">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Mobile Phone
                      </span>
                      <span className="text-[#FFFFFF] font-medium font-numeric text-right">
                        {customerUser.phone || 'Not added'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <form id="edit-profile-form" onSubmit={handleSaveProfile} className="space-y-4">
                    <label className="block space-y-1">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Full Name
                      </span>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Email
                      </span>
                      <input
                        type="email"
                        disabled={Boolean(customerUser.email)}
                        value={customerUser.email ? customerUser.email : editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder={customerUser.email ? undefined : 'Enter your email address'}
                        className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input ${customerUser.email ? 'opacity-75' : ''}`}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                        Mobile Phone
                      </span>
                      <input
                        type="tel"
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                      />
                    </label>
                  </form>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {editingProfile ? (
                  <>
                    <button
                      type="submit"
                      form="edit-profile-form"
                      className="min-h-[42px] px-6 py-2 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
                    >
                      Save Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditName(customerUser.name || '');
                        setEditEmail(customerUser.email || '');
                        setEditPhone(customerUser.phone || '');
                        setEditingProfile(false);
                      }}
                      className="min-h-[42px] px-5 py-2 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  profileSavedOk && (
                    <span role="status" className="inline-flex items-center gap-1.5 text-xs text-emerald-300 font-medium">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 form-check-draw" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                      Profile saved
                    </span>
                  )
                )}
              </div>
            </div>

            {/* 2. Your Booked Appointments */}
            <div className="obsidian-glass rounded-[28px] p-7 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
                      Your Booked Appointments
                    </h2>
                    <p className="text-xs text-[#D6D1E0] mt-0.5">
                      {appointments.length > 0
                        ? `You have ${appointments.length} consultation booking${
                            appointments.length > 1 ? 's' : ''
                          } on your account.`
                        : 'No consultation appointments booked yet.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/consultations')}
                    className="min-h-[38px] px-4 py-1.5 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                  >
                    {eligibleForFollowupDiscount ? 'Book Followup' : 'Book Appointment'}
                  </button>
                </div>

                {eligibleForFollowupDiscount && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-xs text-emerald-300 flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Prior consultation verified — future bookings qualify for{' '}
                      <strong>₹500 In-Person</strong> or <strong>₹350 Video</strong> Followup fees.
                    </span>
                  </div>
                )}

                {appointments.length === 0 ? (
                  <div className="bg-white/[0.05] border border-white/15 rounded-2xl p-5 text-center space-y-3">
                    <p className="text-xs sm:text-sm text-[#E2DFEB] leading-relaxed">
                      Schedule an In-Person (₹1,500 first-time, ₹500 follow-ups) or Online Video
                      (₹1,000 first-time, ₹350 follow-ups) session with Dr. Sahaj or Dr. Pranita.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1">
                    {appointments.map((appt) => renderAppointmentCard(appt))}
                  </div>
                )}
              </div>

              {appointments.length === 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/consultations')}
                    className="min-h-[42px] px-5 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold"
                  >
                    Explore Consultation Slots
                  </button>
                </div>
              )}
            </div>

            {/* 3. Account Password */}
            <form
              onSubmit={handleUpdateAccountPassword}
              noValidate
              className="obsidian-glass rounded-[28px] p-7 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4">
                <div className="border-b border-white/15 pb-3 space-y-1">
                  <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF] flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                    Account Password
                  </h2>
                  <p className="text-xs text-[#D6D1E0] leading-relaxed">
                    Signed in as <span className="text-[#FFFFFF] font-medium">{customerUser.email}</span>. Update your sign-in password below.
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                    Current Password
                  </span>
                  <div className="relative">
                    <input
                      type={showProfileCurrPw ? 'text' : 'password'}
                      value={profileCurrPw}
                      onChange={(e) => setProfileCurrPw(e.target.value)}
                      placeholder="Leave blank if Google-only account"
                      className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl ivory-input"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowProfileCurrPw((v) => !v);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                      aria-label="Toggle current password visibility"
                    >
                      {showProfileCurrPw ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      New Password
                    </span>
                    <div className="relative">
                      <input
                        type={showProfileNewPw ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={profileNewPw}
                        onChange={(e) => setProfileNewPw(e.target.value)}
                        placeholder="Min 8 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-10 py-2 rounded-xl ivory-input"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowProfileNewPw((v) => !v);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#D6D1E0] hover:text-[#FFFFFF] z-10 p-1"
                        aria-label="Toggle new password visibility"
                      >
                        {showProfileNewPw ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                      Confirm New Password
                    </span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={profileConfirmPw}
                      onChange={(e) => setProfileConfirmPw(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={pwUpdating}
                  className="min-h-[44px] px-6 py-2.5 ivory-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold disabled:opacity-50 shrink-0"
                >
                  {pwUpdating ? 'Updating...' : 'Update Password'}
                </button>
                {pwFeedback && (
                  <p
                    id="account-password-feedback"
                    role={pwFeedback.ok ? 'status' : 'alert'}
                    className={`px-3.5 py-2 rounded-xl text-xs flex items-center gap-2 ${
                      pwFeedback.ok
                        ? 'bg-emerald-500/15 border border-emerald-400/45 text-emerald-300'
                        : 'bg-[#C82B52]/20 border border-[#C82B52]/50 text-[#FFB3C6]'
                    }`}
                  >
                    {pwFeedback.ok && (
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 form-check-draw" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    <span>{pwFeedback.message}</span>
                  </p>
                )}
              </div>
            </form>

            {/* 4. Delete Account & Personal Data */}
            <div className="obsidian-glass rounded-[28px] p-7 flex flex-col justify-between space-y-4 border border-rose-500/25">
              <div className="space-y-2 border-b border-white/15 pb-3">
                <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
                  Delete Account &amp; Personal Data
                </h2>
                <p className="text-xs text-[#D6D1E0] leading-relaxed">
                  Permanently deletes your account profile and scrubs personal contact details from past records. This action cannot be undone.
                </p>
              </div>

              {!deleteConfirmOpen ? (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmOpen(true);
                      setDeleteError(null);
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-full border border-rose-400/50 text-xs font-nav uppercase tracking-wider text-rose-300 hover:bg-rose-500/15"
                  >
                    Delete Account
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-nav text-[#E7D3A1]">
                      Enter your current password or type <code className="font-mono">DELETE</code> to confirm
                    </span>
                    <input
                      type="text"
                      value={deleteInput}
                      onChange={(e) => setDeleteInput(e.target.value)}
                      placeholder="Password or DELETE"
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl ivory-input text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={deletingAccount || !deleteInput.trim()}
                      onClick={async () => {
                        setDeletingAccount(true);
                        setDeleteError(null);
                        try {
                          const val = deleteInput.trim();
                          const resp = await fetch('/api/account', {
                            method: 'DELETE',
                            credentials: 'same-origin',
                            headers: buildApiHeaders(customerToken, {
                              'Content-Type': 'application/json',
                            }),
                            body: JSON.stringify({
                              password: val.toUpperCase() === 'DELETE' ? '' : val,
                              confirmText: val.toUpperCase() === 'DELETE' ? 'DELETE' : '',
                            }),
                          });
                          const data = await resp.json().catch(() => ({}));
                          if (!resp.ok) {
                            setDeleteError(data.error || 'Could not delete account.');
                            return;
                          }
                          await logoutCustomer();
                          showToast('Your account and personal data have been deleted.');
                          navigate('/');
                        } finally {
                          setDeletingAccount(false);
                        }
                      }}
                      className="min-h-[40px] px-5 py-2 rounded-full bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-nav uppercase tracking-wider font-semibold disabled:opacity-50"
                    >
                      {deletingAccount ? 'Deleting...' : 'Confirm Permanent Deletion'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmOpen(false);
                        setDeleteInput('');
                        setDeleteError(null);
                      }}
                      className="min-h-[40px] px-4 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-wider"
                    >
                      Cancel
                    </button>
                    {deleteError && (
                      <p role="alert" className="text-xs text-[#FFB3C6]">
                        {deleteError}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'appointments' && customerUser && (
          <div className="max-w-4xl mx-auto obsidian-glass rounded-[28px] p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
                  Your Booked Appointments
                </h2>
                <p className="text-xs text-[#D6D1E0] mt-0.5">
                  Complete record of your In-Person and Online Video consultations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/consultations')}
                className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
              >
                {eligibleForFollowupDiscount ? 'Book Followup Appointment' : 'Book New Appointment'}
              </button>
            </div>

            {eligibleForFollowupDiscount && (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-xs text-emerald-300 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Prior consultation verified — your next booking automatically charges{' '}
                  <strong>₹500 (In-Person Followup)</strong> or{' '}
                  <strong>₹350 (Video Followup)</strong>.
                </span>
              </div>
            )}

            {appointments.length === 0 ? (
              <div className="bg-white/[0.05] border border-white/15 rounded-2xl p-8 text-center text-sm text-[#D6D1E0]">
                You have not booked any appointments with this account yet.
              </div>
            ) : (
              <div className="space-y-4">
                {appointments.map((appt) => renderAppointmentCard(appt))}
              </div>
            )}
          </div>
        )}

        {tab === 'addresses' && customerUser && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-6 space-y-4">
              {customerUser.addresses.length === 0 ? (
                <div className="obsidian-glass rounded-[28px] p-8 text-sm text-[#D6D1E0]">
                  No saved delivery addresses yet.
                </div>
              ) : (
                customerUser.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="obsidian-glass rounded-[28px] p-5 flex justify-between items-start gap-4"
                  >
                    <div className="text-sm space-y-1">
                      <p className="font-semibold text-[#FFFFFF] flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#D4AF37]" />
                        {addr.label} — {addr.fullName}
                      </p>
                      <p className="text-[#E2DFEB]">
                        {addr.houseNo}, {addr.street}, {addr.city}, {addr.state} — {addr.pinCode}
                      </p>
                      <p className="text-xs font-numeric text-[#D6D1E0]">{addr.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label="Delete address"
                      className="p-2 text-[#FF8BA7] hover:text-[#FFFFFF]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-6 obsidian-glass rounded-[28px] p-6 sm:p-7 space-y-4"
            >
              <h2 className="font-editorial text-2xl text-[#FFFFFF] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#D4AF37]" />
                Add Delivery Address
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  placeholder="Label (Home / Office)"
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="Recipient Full Name *"
                  value={addrName}
                  onChange={(e) => setAddrName(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="Phone *"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="House / Flat No. *"
                  value={addrHouse}
                  onChange={(e) => setAddrHouse(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="Building / Street *"
                  value={addrStreet}
                  onChange={(e) => setAddrStreet(e.target.value)}
                  className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="PIN Code *"
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="City *"
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  className="min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
                <input
                  required
                  placeholder="State *"
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  className="sm:col-span-2 min-h-[44px] px-3 py-2 rounded-xl ivory-input"
                />
              </div>
              {authMode === 'register' && (
                <>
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
                  <p className="text-[11px] text-[#D6D1E0] leading-relaxed">
                    By creating an account, you agree to our{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/terms')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Terms and Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/privacy-policy')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Privacy Policy
                    </button>
                    .
                  </p>
                </>
              )}

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'wishlist' && (
          <div>
            {wishlistProducts.length === 0 ? (
              <div className="obsidian-glass rounded-[28px] p-10 text-center text-sm text-[#D6D1E0]">
                Your wishlist has no saved formulations yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {wishlistProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'orders' && customerUser && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="obsidian-glass rounded-[28px] p-10 text-center text-sm text-[#D6D1E0]">
                You have not placed any orders with this account yet.
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="obsidian-glass rounded-[28px] p-6 space-y-3">
                  <div className="flex flex-wrap justify-between gap-3 pb-3 border-b border-white/15">
                    <div>
                      <p className="font-semibold text-[#FFFFFF] font-numeric">{o.reference}</p>
                      <p className="text-xs text-[#D6D1E0]">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')} ·{' '}
                        {o.paymentMethod.toUpperCase()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-[#E7D3A1]">{o.status}</p>
                      <p className="text-sm font-numeric font-semibold text-[#FFFFFF]">
                        ₹{o.totalAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs text-[#E2DFEB] space-y-1">
                    {o.items.map((i) => (
                      <p key={i.productId}>
                        {i.name} × {i.quantity} — ₹{i.lineTotal.toLocaleString('en-IN')}
                      </p>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'track' && (
          <div className="max-w-xl mx-auto obsidian-glass rounded-[28px] p-7 space-y-5">
            <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#D4AF37]" />
              Track Order Status
            </h2>
            <form onSubmit={handleTrackOrder} className="space-y-4">
              <input
                required
                aria-invalid={Boolean(trackErr)}
                aria-describedby={trackErr ? 'track-order-error' : undefined}
                placeholder="Order Reference (e.g. ATMIYA-123456-AB12)"
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
              />
              <input
                required
                aria-invalid={Boolean(trackErr)}
                aria-describedby={trackErr ? 'track-order-error' : undefined}
                placeholder="Order Email or Mobile Number"
                value={trackContact}
                onChange={(e) => setTrackContact(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
              />
              {authMode === 'register' && (
                <>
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
                  <p className="text-[11px] text-[#D6D1E0] leading-relaxed">
                    By creating an account, you agree to our{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/terms')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Terms and Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => navigate('/privacy-policy')}
                      className="text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                    >
                      Privacy Policy
                    </button>
                    .
                  </p>
                </>
              )}

              <button
                type="submit"
                disabled={trackLoading}
                className="min-h-[44px] px-6 py-2.5 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold disabled:opacity-55"
              >
                {trackLoading ? 'Checking...' : 'Check Order Status'}
              </button>
            </form>

            {trackErr && (
              <p id="track-order-error" role="alert" className="text-xs text-[#FF8BA7]">
                {trackErr}
              </p>
            )}

            {trackedOrder && (
              <div className="bg-white/[0.06] border border-white/15 rounded-2xl p-5 text-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-nav uppercase tracking-[0.14em] text-[#D4AF37] font-semibold">
                      Order Reference
                    </p>
                    <p className="font-semibold text-[#FFFFFF] text-base tabular-nums">
                      {trackedOrder.reference}
                    </p>
                    {trackedOrder.createdAt && (
                      <p className="text-[11px] text-[#D6D1E0]/80 mt-0.5">
                        Placed on{' '}
                        {new Date(trackedOrder.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    )}
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[#E7D3A1]">
                    {trackedCourier?.currentStatus || trackedOrder.shiprocket?.status || trackedOrder.status}
                  </span>
                </div>

                {(() => {
                  const steps = ['Confirmed', 'Preparing', 'Dispatched', 'Delivered'];
                  const st = (trackedCourier?.currentStatus || trackedOrder.shiprocket?.status || trackedOrder.status || '').toLowerCase();
                  let activeIdx = 0;
                  if (st.includes('deliver')) activeIdx = 3;
                  else if (st.includes('dispatch') || st.includes('transit') || st.includes('shipped') || st.includes('out for') || st.includes('pickup')) activeIdx = 2;
                  else if (st.includes('prepar') || st.includes('ready') || st.includes('manifest') || st.includes('new')) activeIdx = 1;
                  return (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {steps.map((label, idx) => (
                        <div key={label} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              idx <= activeIdx ? 'bg-[#D4AF37]' : 'bg-white/15'
                            }`}
                          />
                          <p
                            className={`text-[10px] font-nav uppercase tracking-wider text-center ${
                              idx <= activeIdx ? 'text-[#E7D3A1] font-semibold' : 'text-[#D6D1E0]/50'
                            }`}
                          >
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {Array.isArray(trackedOrder.items) && trackedOrder.items.length > 0 && (
                  <div className="border-t border-white/10 pt-3 space-y-2.5">
                    <p className="text-[11px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                      Products Ordered ({trackedOrder.items.length})
                    </p>
                    <div className="space-y-2">
                      {trackedOrder.items.map((item) => (
                        <div
                          key={`${item.productId}-${item.packSize}`}
                          className="flex items-center justify-between gap-3 text-xs text-[#D6D1E0]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="w-10 h-10 rounded-lg object-cover border border-white/15 shrink-0 bg-white/5"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 flex items-center justify-center shrink-0 text-[11px] font-semibold text-[#E7D3A1]">
                                {item.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-[#FFFFFF] font-medium truncate">{item.name}</p>
                              <p className="text-[11px] text-[#D6D1E0]/80">
                                {item.packSize ? `${item.packSize} · ` : ''}₹
                                {item.unitPrice.toLocaleString('en-IN')} × {item.quantity}
                              </p>
                            </div>
                          </div>
                          <span className="tabular-nums text-[#FFFFFF] font-semibold shrink-0">
                            ₹{item.lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-white/10 pt-2.5 space-y-1 text-xs text-[#D6D1E0]">
                      {typeof trackedOrder.subtotal === 'number' && (
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <span className="tabular-nums">₹{trackedOrder.subtotal.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {typeof trackedOrder.discountAmount === 'number' && trackedOrder.discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-300">
                          <span>Discount{trackedOrder.couponCode ? ` (${trackedOrder.couponCode})` : ''}</span>
                          <span className="tabular-nums">-₹{trackedOrder.discountAmount.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {typeof trackedOrder.shippingCharge === 'number' && (
                        <div className="flex justify-between">
                          <span>Shipping</span>
                          <span className="tabular-nums">₹{trackedOrder.shippingCharge.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      {typeof trackedOrder.taxAmount === 'number' && trackedOrder.taxAmount > 0 && (
                        <div className="flex justify-between">
                          <span>Tax</span>
                          <span className="tabular-nums">₹{trackedOrder.taxAmount.toLocaleString('en-IN')}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-semibold text-[#FFFFFF] pt-1 border-t border-white/10">
                        <span>Total ({trackedOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Prepaid'})</span>
                        <span className="tabular-nums">₹{trackedOrder.totalAmount?.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </div>
                )}

                {trackedOrder.customer && (
                  <div className="border-t border-white/10 pt-3 space-y-1 text-xs text-[#D6D1E0]">
                    <p className="text-[11px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                      Delivery &amp; Payment Details
                    </p>
                    <p>
                      <strong className="text-[#FFFFFF]">{trackedOrder.customer.fullName}</strong> ·{' '}
                      {trackedOrder.customer.phone}
                    </p>
                    {trackedOrder.customer.shippingAddress && (
                      <p className="text-[#D6D1E0]/85 leading-relaxed">
                        {trackedOrder.customer.shippingAddress.houseNo},{' '}
                        {trackedOrder.customer.shippingAddress.street}
                        {trackedOrder.customer.shippingAddress.landmark
                          ? `, ${trackedOrder.customer.shippingAddress.landmark}`
                          : ''}
                        , {trackedOrder.customer.shippingAddress.city},{' '}
                        {trackedOrder.customer.shippingAddress.state} —{' '}
                        {trackedOrder.customer.shippingAddress.pinCode}
                      </p>
                    )}
                    <p className="text-[11px] text-[#D6D1E0]/75">
                      Payment Status: {trackedOrder.paymentStatus}
                    </p>
                  </div>
                )}

                {(trackedCourier || trackedOrder.shiprocket?.orderId) && (
                  <div className="border-t border-white/10 pt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold inline-flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5" />
                        Shiprocket Live Tracking
                      </p>
                      {(trackedCourier?.trackUrl || trackedOrder.shiprocket?.awbCode) && (
                        <a
                          href={
                            trackedCourier?.trackUrl ||
                            `https://shiprocket.co/tracking/${encodeURIComponent(
                              trackedOrder.shiprocket?.awbCode || '',
                            )}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#E7D3A1] underline inline-flex items-center gap-1 hover:text-[#FFFFFF]"
                        >
                          Live Courier Link <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#D6D1E0]">
                      {(trackedCourier?.shiprocketOrderId || trackedOrder.shiprocket?.orderId) && (
                        <div>
                          Shiprocket Order:{' '}
                          <strong className="text-[#FFFFFF] tabular-nums">
                            #{trackedCourier?.shiprocketOrderId || trackedOrder.shiprocket?.orderId}
                          </strong>
                        </div>
                      )}
                      {(trackedCourier?.shipmentId || trackedOrder.shiprocket?.shipmentId) && (
                        <div>
                          Shipment ID:{' '}
                          <strong className="text-[#FFFFFF] tabular-nums">
                            #{trackedCourier?.shipmentId || trackedOrder.shiprocket?.shipmentId}
                          </strong>
                        </div>
                      )}
                      {(trackedCourier?.courierName || trackedOrder.shiprocket?.courierName) && (
                        <div>
                          Courier:{' '}
                          <strong className="text-[#FFFFFF]">
                            {trackedCourier?.courierName || trackedOrder.shiprocket?.courierName}
                          </strong>
                        </div>
                      )}
                      {(trackedCourier?.awbCode || trackedOrder.shiprocket?.awbCode) && (
                        <div>
                          AWB:{' '}
                          <strong className="text-[#FFFFFF] tabular-nums">
                            {trackedCourier?.awbCode || trackedOrder.shiprocket?.awbCode}
                          </strong>
                        </div>
                      )}
                      {trackedCourier?.etd && (
                        <div className="sm:col-span-2">
                          Est. Delivery: <strong className="text-[#FFFFFF]">{trackedCourier.etd}</strong>
                        </div>
                      )}
                    </div>

                    {trackedCourier?.activities && trackedCourier.activities.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {trackedCourier.activities.map((act, idx) => (
                          <div
                            key={`${act.date}-${idx}`}
                            className="text-[11px] text-[#D6D1E0] border-l-2 border-[#D4AF37]/50 pl-2.5 py-0.5"
                          >
                            <p className="text-[#FFFFFF] font-medium">{act.activity}</p>
                            <p className="text-[#D6D1E0]/75">
                              {[act.location, act.date].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Customer Assessment Results Section */}
        {tab === 'assessments' && customerUser && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="obsidian-glass rounded-[28px] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
                  Personal Wellness Archive
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF] mt-1">
                  Your Assessment <span className="italic text-[#E7D3A1]">Results</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('/assessments')}
                className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2 shrink-0"
              >
                <ClipboardCheck className="w-4 h-4" /> Take New Assessment
              </button>
            </div>

            {assessmentResults.length === 0 ? (
              <div className="obsidian-glass rounded-[28px] p-10 text-center space-y-4">
                <ClipboardCheck className="w-10 h-10 text-[#D4AF37] mx-auto" />
                <p className="text-sm text-[#D6D1E0]">
                  You haven’t saved any assessment results yet. Complete any Ayurvedic or wellness self-assessment
                  while signed in to archive your PDF reports here.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/assessments')}
                  className="min-h-[44px] px-6 py-2.5 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
                >
                  Explore Assessments
                </button>
              </div>
            ) : (
              assessmentResults.map((res) => (
                <div
                  key={res.id}
                  className="obsidian-glass rounded-[28px] p-6 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-nav uppercase tracking-[0.14em] text-[#E7D3A1]">
                      <span>
                        {new Date(res.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                      <span>•</span>
                      <span>Participant: {res.participant.name || res.userName}</span>
                    </div>
                    <h3 className="font-editorial text-2xl text-[#FFFFFF]">{res.assessmentTitle}</h3>
                    <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">{res.summaryText}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => downloadAssessmentPdf(res)}
                    className="min-h-[44px] px-5 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
                  >
                    <Download className="w-4 h-4" /> Download PDF
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
