import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { firstAllowedPath } from '@/lib/permissions';

export const dynamic = 'force-dynamic';

/** Entry for the team (home-screen app, «دخول الفريق»): the first page this person may open. */
export default async function AppEntry() {
  const s = await getSession();
  redirect(s ? firstAllowedPath(s.permissions) : '/login');
}
