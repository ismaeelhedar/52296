import { getSession } from '@/lib/session';
import { db, exportBackup, logActivity, mutate } from '@/lib/store';

/** Owner only: the whole installation as one JSON file (includes password hashes and the QR secret: keep it private). */
export async function GET() {
  return mutate(async () => {
    const s = await getSession();
    if (!s) return new Response('Unauthorized', { status: 401 });
    if (!s.isOwner) return new Response('Forbidden', { status: 403 });
    const body = JSON.stringify(await exportBackup(db()));
    logActivity(s.user.id, 'backup.downloaded', 'settings', 'backup', '-', { bytes: body.length });
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    return new Response(body, {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="wedding-backup-${stamp}.json"`, 'Cache-Control': 'no-store' },
    });
  });
}
