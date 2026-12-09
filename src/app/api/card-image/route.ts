import { getAsset } from '@/lib/store';

/** Public: the image printed on invitation cards (the public invitation page needs it). */
export async function GET() {
  const a = await getAsset('card-image');
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(a.data), {
    headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
