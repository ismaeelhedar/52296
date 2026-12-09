import { getAsset } from '@/lib/store';

/** Public: link-preview image for invitation links (WhatsApp fetches it without a session). */
export async function GET() {
  const a = await getAsset('og-image');
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(a.data), {
    headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
