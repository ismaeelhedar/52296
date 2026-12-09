import { getAsset } from '@/lib/store';

/** Public: the wedding page's music. Supports Range requests (iPhone Safari needs them to play audio). */
export async function GET(req: Request) {
  const a = await getAsset('landing-music');
  if (!a) return new Response('Not found', { status: 404 });
  const size = a.data.length;
  const base = { 'Content-Type': a.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=86400, immutable', 'X-Content-Type-Options': 'nosniff' };
  const range = req.headers.get('range');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (m) {
    let start = m[1] ? Number(m[1]) : NaN;
    let end = m[2] ? Number(m[2]) : size - 1;
    if (Number.isNaN(start)) { start = Math.max(0, size - end); end = size - 1; } // suffix range: last N bytes
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    end = Math.min(end, size - 1);
    return new Response(new Uint8Array(a.data.subarray(start, end + 1)), { status: 206, headers: { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) } });
  }
  return new Response(new Uint8Array(a.data), { headers: { ...base, 'Content-Length': String(size) } });
}
