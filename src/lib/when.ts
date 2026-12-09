import type { Settings } from './types';

/** The wedding moment (ms since epoch), from the date/time typed in Settings, in the wedding's time zone. */
export function weddingStart(s: Pick<Settings, 'date' | 'time' | 'timezone'>): number {
  const [y, mo, d] = s.date.split('-').map(Number);
  const [h, mi] = (s.time || '19:00').split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: s.timezone || 'Asia/Damascus', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(guess));
  const g = (k: string) => Number(parts.find((p) => p.type === k)?.value);
  return guess - (Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - guess);
}

export type Phase = 'before' | 'live' | 'after';
/** before the wedding (preparation) · the day itself · after (summary and thanks) */
export function weddingPhase(start: number, lastScanAt: number | null, now = Date.now()): Phase {
  if (lastScanAt && now - lastScanAt < 45 * 60_000) return 'live'; // scanning right now
  if (now < start - 3 * 3600_000) return 'before';
  if (now > start + 10 * 3600_000) return 'after';
  return 'live';
}
