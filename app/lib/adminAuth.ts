import crypto from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'admin_session';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function getPasscode(): string {
  // shortcut: falls back to NEXT_PUBLIC_ADMIN_PASSCODE so existing .env.local keeps working until renamed to ADMIN_PASSCODE
  return process.env.ADMIN_PASSCODE || process.env.NEXT_PUBLIC_ADMIN_PASSCODE || '';
}

function sha256(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function signPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

export function verifyPasscode(input: string): boolean {
  const expected = getPasscode();
  if (!expected || !input) return false;
  return crypto.timingSafeEqual(sha256(input), sha256(expected));
}

export function createSessionToken(): string {
  const secret = getPasscode();
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${expiresAt}.${crypto.randomBytes(16).toString('hex')}`;
  const sig = signPayload(payload, secret);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  const secret = getPasscode();
  if (!token || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expiresStr, nonce, sig] = parts;
  const expiresAt = Number(expiresStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expectedSig = signPayload(`${expiresStr}.${nonce}`, secret);
  if (sig.length !== expectedSig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig));
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(COOKIE_NAME)?.value);
}

export { COOKIE_NAME, SESSION_TTL_MS };
