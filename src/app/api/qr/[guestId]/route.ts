import QRCode from 'qrcode';
import { getSession } from '@/lib/session';
import { db, mutate } from '@/lib/store';
import { qrPayload } from '@/lib/tokens';

/**
 * DEMO MODE ONLY: renders the QR of seeded guests so you can test scanning.
 * In production plaintext tokens are never stored, so this route returns 404.
 */
export async function GET(req: Request, ctx: { params: Promise<{ guestId: string }> }) {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return new Response('Not found', { status: 404 });
  return mutate(() => handle(req, ctx)); // read-only: nothing is written when nothing changed
}

async function handle(_req: Request, { params }: { params: Promise<{ guestId: string }> }) {
  const s = await getSession();
  if (!s || !s.permissions.has('qr.download')) return new Response('Forbidden', { status: 403 });
  const { guestId } = await params;
  const q = db().qr.find((x) => x.guestId === guestId && x.status === 'active');
  if (!q?.demoPlainToken) return new Response('Not found', { status: 404 });
  const png = await QRCode.toBuffer(qrPayload(q.demoPlainToken), { errorCorrectionLevel: 'Q', margin: 4, width: 1024, color: { dark: '#141B2D', light: '#FFFFFF' } });
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } });
}
