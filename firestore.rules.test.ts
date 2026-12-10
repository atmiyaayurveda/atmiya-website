import { readFileSync } from 'fs';

/**
 * Security Rule Verification Suite ("The Dirty Dozen" & Eight Pillars).
 * Validates all 12 adversarial payloads against DRAFT_firestore.rules / firestore.rules
 * when executed with @firebase/rules-unit-testing + Firestore Emulator.
 */

export const DIRTY_DOZEN_ASSERTIONS = [
  {
    id: 1,
    name: 'ID Poisoning (1.5 KB Document ID)',
    targetPath: `/products/${'x'.repeat(1500)}`,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Admin Email Spoof',
    auth: { uid: 'spoof-admin', token: { email: 'qaah720@gmail.com', email_verified: false } },
    targetPath: '/products/prod-test-1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow / Ghost Field Injection',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/users/user-1',
    payload: { isVerifiedAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Privilege Escalation via User Role',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/users/user-1',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Cross-User PII Read Blanket',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    targetPath: '/users/user-b/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unauthorized Collection List Scraping',
    auth: { uid: 'user-a', token: { email: 'a@example.com', email_verified: true } },
    targetPath: '/orders',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Subcollection Write Without Parent User',
    auth: { uid: 'orphan-user', token: { email: 'orphan@example.com', email_verified: true } },
    targetPath: '/users/orphan-user/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-Forged Timestamp on Create',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/orders/ord-forged-time',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Field Tampering on Update',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/users/user-1',
    payload: { id: 'someone-else' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Resurrection on Delivered Order',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/orders/ord-delivered',
    payload: { status: 'Confirmed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized Product Image Bomb (>450 KB)',
    auth: { uid: 'admin-1', token: { email: 'qaah720@gmail.com', email_verified: true } },
    targetPath: '/product_images/img-bomb',
    payload: { dataUrl: `data:image/webp;base64,${'A'.repeat(500000)}` },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Type Poisoning on Whitelisted Update Key',
    auth: { uid: 'user-1', token: { email: 'user1@example.com', email_verified: true } },
    targetPath: '/users/user-1',
    payload: { wishlist: [12345] },
    expected: 'PERMISSION_DENIED',
  },
];

// Verify rules file structure at load time
export function verifyRulesSource(): boolean {
  const rules = readFileSync('firestore.rules', 'utf8');
  return (
    rules.includes("rules_version = '2';") &&
    rules.includes('match /{document=**}') &&
    rules.includes('email_verified == true') &&
    rules.includes('affectedKeys().hasOnly')
  );
}
