import { databaseMissing, db, mutate } from '@/lib/store';

/** Public: "add to calendar" file for the wedding (location only when the page shows the venue). */
export async function GET() {
  if (databaseMissing) return new Response('Not found', { status: 404 });
  const s = await mutate(async () => db().settings);
  if (!s.landing.enabled) return new Response('Not found', { status: 404 });
  // local wedding time → UTC using the wedding time zone
  const [y, mo, d] = s.date.split('-').map(Number);
  const [h, mi] = (s.time || '19:00').split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: s.timezone || 'Asia/Damascus', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const offset = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - guess;
  const start = new Date(guess - offset);
  const end = new Date(start.getTime() + 4 * 3600_000);
  const fmt = (x: Date) => x.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (t: string) => t.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const title = `حفل زفاف ${s.groomName.split(' ')[0]} و${s.brideName.split(' ')[0]}`;
  const where = s.landing.showVenue ? [s.venueName, s.venueAddress].filter(Boolean).join(' · ') : '';
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//wedding//ar', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:wedding-${s.date}@invite`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(start)}`, `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(title)}`, ...(where ? [`LOCATION:${esc(where)}`] : []), `DESCRIPTION:${esc(s.landing.welcome || title)}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="wedding.ics"', 'Cache-Control': 'no-store' } });
}
