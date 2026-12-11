import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import type { Env, TokenPayload } from './types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlEncodeString(str: string): string {
  return base64UrlEncodeBytes(encoder.encode(str));
}

export function base64UrlDecodeBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function base64UrlDecodeString(b64url: string): string {
  return decoder.decode(base64UrlDecodeBytes(b64url));
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  return timingSafeEqualBytes(encoder.encode(a), encoder.encode(b));
}

export function randomHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length > 128) {
    throw new Error('Password exceeds maximum allowed length.');
  }
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: encoder.encode(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `pbkdf2:100000:${saltHex}:${bytesToHex(new Uint8Array(derivedBits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return false;
  }
  if (!storedHash || typeof storedHash !== 'string') return false;

  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]);
    const salt = parts[2];
    const expectedHex = parts[3];
    if (!Number.isFinite(iterations) || iterations < 1000 || !salt || !expectedHex) return false;
    const keyMaterial = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: encoder.encode(salt),
        iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    const derivedHex = bytesToHex(new Uint8Array(derivedBits));
    return timingSafeEqualStrings(derivedHex, expectedHex);
  }

  // Legacy scrypt format from server/store.ts: "<salt>:<64-byte-hex>"
  const parts = storedHash.split(':');
  if (parts.length === 2 && parts[0] && parts[1]) {
    try {
      const nodeCrypto = await import('node:crypto');
      const [salt, keyHex] = parts;
      const keyBuf = hexToBytes(keyHex);
      const derived = new Uint8Array(nodeCrypto.scryptSync(password, salt, 64));
      return timingSafeEqualBytes(keyBuf, derived);
    } catch {
      return false;
    }
  }
  return false;
}

export function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '');
}

export async function getSessionSecret(env: Env): Promise<string> {
  const explicit = cleanEnv(env.SESSION_SECRET);
  if (explicit && explicit.length >= 16) return explicit;
  const seed =
    cleanEnv(env.FIREBASE_PRIVATE_KEY) ||
    cleanEnv(env.CASHFREE_SECRET_KEY) ||
    cleanEnv(env.ADMIN_PASSCODE) ||
    `${firebaseConfig.projectId}:${firebaseConfig.firestoreDatabaseId}:${firebaseConfig.apiKey}`;
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(`atmiya-session:${seed}`));
  return bytesToHex(new Uint8Array(digest));
}

async function hmacSha256Base64Url(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return base64UrlEncodeBytes(new Uint8Array(sig));
}

export async function signToken(
  payload: Omit<TokenPayload, 'exp' | 'iat'>,
  secret: string,
  ttlSeconds = 60 * 60 * 24 * 7,
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: TokenPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encoded = base64UrlEncodeString(JSON.stringify(fullPayload));
  const sig = await hmacSha256Base64Url(secret, encoded);
  return `${encoded}.${sig}`;
}

export async function verifyToken(
  token: string | undefined | null,
  secret: string,
): Promise<TokenPayload | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = await hmacSha256Base64Url(secret, encoded);
  if (!timingSafeEqualStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecodeString(encoded)) as TokenPayload;
    if (!parsed.sub || !parsed.role || typeof parsed.exp !== 'number' || typeof parsed.iat !== 'number') {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function verifyHmacSha256Base64(
  secret: string,
  payload: string,
  providedSignature: string,
): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)));
  let binary = '';
  for (let i = 0; i < sigBytes.length; i++) {
    binary += String.fromCharCode(sigBytes[i]);
  }
  const expectedB64 = btoa(binary);
  return timingSafeEqualStrings(providedSignature.trim(), expectedB64);
}

// ==================== FIREBASE ID TOKEN VERIFICATION ====================

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

let cachedJwks: { keys: Record<string, GoogleJwk>; expiresAt: number } | null = null;

async function getGoogleSecureTokenJwks(): Promise<Record<string, GoogleJwk>> {
  const now = Date.now();
  if (cachedJwks && cachedJwks.expiresAt > now) {
    return cachedJwks.keys;
  }
  const resp = await fetch(
    'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public keys for ID token verification.');
  }
  const body = (await resp.json()) as { keys?: GoogleJwk[] };
  const map: Record<string, GoogleJwk> = {};
  for (const k of body.keys || []) {
    if (k.kid) map[k.kid] = k;
  }
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cc);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedJwks = { keys: map, expiresAt: now + ttlMs };
  return map;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlDecodeString(headerB64)) as { alg?: string; kid?: string };
  const payload = JSON.parse(base64UrlDecodeString(payloadB64)) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }

  const jwks = await getGoogleSecureTokenJwks();
  const jwk = jwks[header.kid];
  if (!jwk) {
    throw new Error('Unknown Firebase signing key ID.');
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk as JsonWebKey,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const sigBytes = base64UrlDecodeBytes(sigB64);
  const validSig = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    sigBytes as unknown as BufferSource,
    encoder.encode(`${headerB64}.${payloadB64}`),
  );
  if (!validSig) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${firebaseConfig.projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (!payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid Firebase subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid Firebase token issued-at timestamp.');
  }
  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Verified Google email address is required.');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: payload.name?.trim(),
  };
}

// ==================== FIREBASE SERVICE ACCOUNT OAUTH2 ====================

let cachedSaToken: { token: string; expiresAt: number; cacheKey: string } | null = null;
let lastSaError: string | null = null;

export function getLastServiceAccountError(): string | null {
  return lastSaError;
}

function readEnvVal(env: Env, key: keyof Env): string {
  const direct = env[key];
  if (typeof direct === 'string' && direct.length > 0) return cleanEnv(direct);
  if (typeof process !== 'undefined' && process.env && typeof process.env[key as string] === 'string') {
    return cleanEnv(process.env[key as string]);
  }
  return '';
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, '\n');
  const b64 = normalized
    .replace(/-----BEGIN [A-Z ]+-----/g, '')
    .replace(/-----END [A-Z ]+-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function hasServiceAccountConfig(env: Env): boolean {
  if (readEnvVal(env, 'FIREBASE_SERVICE_ACCOUNT_JSON')) return true;
  return Boolean(readEnvVal(env, 'FIREBASE_CLIENT_EMAIL') && readEnvVal(env, 'FIREBASE_PRIVATE_KEY'));
}

export async function getServiceAccountAccessToken(env: Env): Promise<string | null> {
  let clientEmail = readEnvVal(env, 'FIREBASE_CLIENT_EMAIL');
  let privateKey = readEnvVal(env, 'FIREBASE_PRIVATE_KEY');

  const rawJson = readEnvVal(env, 'FIREBASE_SERVICE_ACCOUNT_JSON');
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as { client_email?: string; private_key?: string };
      if (parsed.client_email) clientEmail = parsed.client_email;
      if (parsed.private_key) privateKey = parsed.private_key;
    } catch {
      const emailMatch = /"client_email"\s*:\s*"([^"]+)"/.exec(rawJson);
      const keyMatch = /"private_key"\s*:\s*"([\s\S]*?-----END [A-Z ]+-----[\\n\r\n]*)"/.exec(rawJson);
      if (emailMatch?.[1]) clientEmail = emailMatch[1];
      if (keyMatch?.[1]) privateKey = keyMatch[1];
      if (!clientEmail || !privateKey) {
        lastSaError = 'invalid_json';
        return null;
      }
    }
  }

  if (!clientEmail || !privateKey) {
    lastSaError = 'missing';
    return null;
  }

  const cacheKey = `${clientEmail}:${privateKey.slice(0, 32)}`;
  const now = Date.now();
  if (cachedSaToken && cachedSaToken.cacheKey === cacheKey && cachedSaToken.expiresAt > now + 60_000) {
    return cachedSaToken.token;
  }

  try {
    const nowSec = Math.floor(now / 1000);
    const headerB64 = base64UrlEncodeString(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claimsB64 = base64UrlEncodeString(
      JSON.stringify({
        iss: clientEmail,
        scope: 'https://www.googleapis.com/auth/datastore',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      }),
    );
    const signingInput = `${headerB64}.${claimsB64}`;
    const key = await crypto.subtle.importKey(
      'pkcs8',
      pemToArrayBuffer(privateKey),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(signingInput));
    const assertion = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(sig))}`;

    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    const ttlMs = (data.expires_in ? Number(data.expires_in) : 3600) * 1000;
    cachedSaToken = { token: data.access_token, expiresAt: now + ttlMs, cacheKey };
    return data.access_token;
  } catch {
    return null;
  }
}
