# Atmiya Ayurveda — Luxury Ayurvedic E-Commerce & Consultation Platform

## Overview
Full-stack React + TypeScript + Tailwind CSS + Express (`server.ts`) web application for **Atmiya Ayurveda** (Andheri West, Mumbai).

### Implemented Architecture
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Cormorant Garamond & Manrope typography, Three.js 3D Living Botanical canvas (with automatic reduced-motion and mobile fallback), and responsive layouts tested across 360px–1920px.
- **Backend (`server.ts`)**: Express API on port 3000 with persistent storage (`data/store.json`), server-side price/coupon/shipping/tax recalculation, Cashfree PG v2023-08-01 order creation/verification/webhook HMAC verification, customer authentication (`scrypt` + HMAC-SHA256 Bearer tokens), consultation enquiries, and protected Clinic Administration (`/admin`).

## Environment Variables (`.env.example`)
Configure these server-side environment variables in your hosting environment (never expose secrets in `VITE_*` variables):
- `ADMIN_PASSCODE` — Optional clinic admin passcode. If omitted on first run, `/admin` presents a one-time setup form to claim and hash the initial passcode.
- `CASHFREE_ENV` — `sandbox` (default) or `production`.
- `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_WEBHOOK_SECRET` — Required for Cashfree online payments (UPI, Cards, Net Banking).
- `EMAIL_NOTIFICATION_WEBHOOK_URL`, `ORDER_NOTIFICATION_EMAIL` — Optional server-side relay for notifying `atmiyaayurveda@gmail.com` and customers.
- `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `BUSINESS_WHATSAPP_NUMBER` — Optional WhatsApp Cloud API notifications.

## Local Development & Production
```bash
npm install
npm run dev      # Runs Express + Vite middleware on port 3000
npm run build    # Builds Vite production bundle to dist/
NODE_ENV=production npm start
```

## Remaining Placeholders Requiring Clinic Input
- Verified INR prices (`[ADD PRICE]`) and official pack sizes/labels via `/admin`.
- Official Atmiya Ayurveda product packaging photographs and doctor portraits (uploadable in `/admin`).
- Confirmed clinic consultation hours, complete Andheri West street address, and verified Google Maps URL.
- Consented patient testimonial videos (section stays hidden until supplied).
