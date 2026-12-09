import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { Locale, Session } from './types';
import { db, loadStore } from './store';
import { sign, unsign } from './tokens';

export const SESSION_COOKIE = 'wd_session';
export const LOCALE_COOKIE = 'wd_locale';

/**
 * Auth: an HttpOnly cookie holding "<userId>:<sessionVersion>", signed with the installation secret.
 * Changing a password or "end sessions" bumps the version, which signs out every device of that user.
 * Permissions are re-read on every request, so role changes apply immediately.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const jar = await cookies();
  const s = await loadStore();
  const raw = unsign(jar.get(SESSION_COOKIE)?.value);
  if (!raw) return null;
  const [id, ver] = raw.split(':');
  const auth = s.auth[id];
  if (!auth || String(auth.ver) !== ver) return null;
  const user = s.users.find((u) => u.id === id);
  if (!user || user.status !== 'active') return null;
  const role = s.roles.find((r) => r.id === user.roleId);
  if (!role) return null;
  const permissions = new Set(role.isOwner ? s.roles.find((r) => r.isOwner)!.permissions : role.permissions);
  return { user, role, permissions, isOwner: role.isOwner };
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect('/login');
  return s;
}

/** For pages and layouts: redirects to /access-denied when missing. */
export async function requirePermission(...anyOf: string[]): Promise<Session> {
  const s = await requireSession();
  if (!anyOf.some((p) => s.permissions.has(p))) redirect(`/access-denied?need=${encodeURIComponent(anyOf[0])}`);
  return s;
}

export class ForbiddenError extends Error {
  constructor(public permission: string) { super(`FORBIDDEN:${permission}`); }
}

/** For server actions / route handlers: throws, never trusts the client. */
export async function assertPermission(...anyOf: string[]): Promise<Session> {
  const s = await getSession();
  if (!s) throw new ForbiddenError('session');
  if (!anyOf.some((p) => s.permissions.has(p))) throw new ForbiddenError(anyOf[0]);
  return s;
}

export async function getLocale(): Promise<Locale> {
  const jar = await cookies();
  const v = jar.get(LOCALE_COOKIE)?.value;
  return v === 'en' ? 'en' : 'ar';
}

export function sessionCookieValue(userId: string) {
  return sign(`${userId}:${db().auth[userId]?.ver ?? 0}`);
}
