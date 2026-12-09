import { getAsset } from '@/lib/store';

/** Public: home-screen icon (drawn from the wedding monogram/image and colours). */
export async function GET(req: Request) {
  const a = await getAsset('app-icon');
  if (!a) return Response.redirect(new URL('/icon-default.png', req.url), 302);
  return new Response(new Uint8Array(a.data), {
    headers: { 'Content-Type': a.mime, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
  });
}
