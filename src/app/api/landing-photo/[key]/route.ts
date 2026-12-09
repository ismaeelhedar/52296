import { getAsset } from '@/lib/store';

/** Public: photos of the wedding page (hero, gallery). */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!/^(hero|g-\d{10,16})$/.test(key)) return new Response('Not found', { status: 404 });
  const a = await getAsset(`landing-${key}`);
  if (!a) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(a.data), {
    headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
