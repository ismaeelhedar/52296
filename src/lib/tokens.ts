import 'server-only';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';

// The secret is generated once per installation and stored with the data (see store.ts),
// so it is never in the source code. An env var, if set, takes precedence.
let SECRET = process.env.QR_TOKEN_PEPPER || '';
export function setTokenSecret(s: string) {
  if (!process.env.QR_TOKEN_PEPPER && s) SECRET = s;
}
function secret() {
  if (!SECRET) throw new Error('Token secret not loaded');
  return SECRET;
}

/** 32 random bytes, base64url (43 chars). Never derived from IDs. */
export function newQrToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Only this hash is stored. The plaintext token is never logged. */
export function hashToken(token: string): string {
  return createHmac('sha256', secret()).update(token).digest('hex');
}

/** Versioned opaque payload: WG1:<token>. No personal data. */
export function qrPayload(token: string): string {
  return `WG1:${token}`;
}

/** Accepts WG1:<token>, a raw token, or a URL whose last path segment is the token. */
export function parsePayload(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.startsWith('WG1:')) return s.slice(4) || null;
  try {
    const u = new URL(s);
    const seg = u.pathname.split('/').filter(Boolean).pop();
    return seg && /^[A-Za-z0-9_-]{20,}$/.test(seg) ? seg : null;
  } catch {
    return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : null;
  }
}

export const uuid = () => randomUUID();

export function sign(value: string): string {
  return `${value}.${createHmac('sha256', secret() + ':session').update(value).digest('base64url').slice(0, 32)}`;
}
export function unsign(signed: string | undefined): string | null {
  if (!signed) return null;
  const i = signed.lastIndexOf('.');
  if (i < 1) return null;
  const v = signed.slice(0, i);
  const a = Buffer.from(sign(v));
  const b = Buffer.from(signed);
  return a.length === b.length && timingSafeEqual(a, b) ? v : null;
}

/** scrypt password hash: scrypt$<salt>$<hash> */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64url')}$${scryptSync(password, salt, 64).toString('base64url')}`;
}
export function verifyPassword(password: string, stored: string | undefined): boolean {
  const [alg, salt, hash] = (stored ?? '').split('$');
  if (alg !== 'scrypt' || !salt || !hash) {
    scryptSync(password, 'timing-pad', 64); // same cost whether the account exists or not
    return false;
  }
  const a = scryptSync(password, Buffer.from(salt, 'base64url'), 64);
  const b = Buffer.from(hash, 'base64url');
  return a.length === b.length && timingSafeEqual(a, b);
}
