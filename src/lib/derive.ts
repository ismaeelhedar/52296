import 'server-only';
import type { DisplayQrStatus, Guest, QrCode, Tx } from './types';
import { db } from './store';

export interface GuestSummary {
  checkedIn: number;
  remaining: number;
  qr: QrCode | null;
  display: DisplayQrStatus;
  lastTx: Tx | null;
}

/** checked-in = sum of all capacity-counting transactions, including negative reversals. */
export function checkedInFor(guestId: string, tx: Tx[] = db().tx): number {
  return Math.max(0, tx.filter((t) => t.guestId === guestId && t.countsTowardCapacity).reduce((a, t) => a + t.count, 0));
}

export function activeQrFor(guestId: string): QrCode | null {
  const list = db().qr.filter((q) => q.guestId === guestId);
  return list.find((q) => q.status === 'active') ?? list.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt))[0] ?? null;
}

/** The one place the displayed status is derived (mirrors public.display_qr_status in SQL). */
export function displayStatus(qr: QrCode | null, allowed: number, checkedIn: number): DisplayQrStatus {
  if (!qr) return 'none';
  if (qr.status === 'revoked') return 'revoked';
  if (qr.status === 'expired' || (qr.expiresAt && new Date(qr.expiresAt) <= new Date())) return 'expired';
  if (qr.status === 'replaced') return 'none';
  if (checkedIn >= allowed) return 'used';
  if (checkedIn > 0) return 'partial';
  return 'active';
}

export function summaries(): Map<string, GuestSummary> {
  const s = db();
  const sums = new Map<string, number>();
  const last = new Map<string, Tx>();
  for (const t of s.tx) {
    if (t.countsTowardCapacity) sums.set(t.guestId, (sums.get(t.guestId) ?? 0) + t.count);
    if (t.kind === 'checkin') { const l = last.get(t.guestId); if (!l || l.at < t.at) last.set(t.guestId, t); }
  }
  const qrBy = new Map<string, QrCode>();
  for (const q of s.qr) {
    const cur = qrBy.get(q.guestId);
    if (!cur || (q.status === 'active' && cur.status !== 'active') || (cur.status !== 'active' && q.generatedAt > cur.generatedAt)) qrBy.set(q.guestId, q);
  }
  const out = new Map<string, GuestSummary>();
  for (const gst of s.guests) {
    const ci = Math.max(0, sums.get(gst.id) ?? 0);
    const q = qrBy.get(gst.id) ?? null;
    out.set(gst.id, { checkedIn: ci, remaining: Math.max(0, gst.allowed - ci), qr: q, display: displayStatus(q, gst.allowed, ci), lastTx: last.get(gst.id) ?? null });
  }
  return out;
}

export function activeGuests(): Guest[] {
  return db().guests.filter((x) => !x.archivedAt);
}

export function dashboardStats() {
  const s = db();
  const sm = summaries();
  const gs = activeGuests();
  const allowed = gs.reduce((a, x) => a + x.allowed, 0);
  const checked = gs.reduce((a, x) => a + (sm.get(x.id)?.checkedIn ?? 0), 0);
  const qrCounts = { none: 0, active: 0, partial: 0, used: 0, revoked: 0, expired: 0 } as Record<DisplayQrStatus, number>;
  gs.forEach((x) => { qrCounts[sm.get(x.id)!.display]++; });
  const noArrival = gs.filter((x) => (sm.get(x.id)?.checkedIn ?? 0) === 0).length;
  const fifteenAgo = Date.now() - 15 * 60000;
  const last15 = s.tx.filter((t) => t.kind === 'checkin' && new Date(t.at).getTime() >= fifteenAgo).reduce((a, t) => a + t.count, 0);
  const byMethod = { qr: 0, manual: 0, override: 0 };
  s.tx.forEach((t) => { if (t.kind === 'checkin' && t.method in byMethod) byMethod[t.method as keyof typeof byMethod] += t.count; });
  return { invitations: gs.length, allowed, checked, remaining: Math.max(0, allowed - checked), pct: allowed ? (checked / allowed) * 100 : 0, qrCounts, noArrival, last15, byMethod,
    complete: qrCounts.used, partial: qrCounts.partial };
}

/** Bucket check-ins by N minutes in the wedding time zone (date_bin in SQL). */
export function timeline(minutes = 15) {
  const s = db();
  const tz = s.settings.timezone;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false });
  const buckets = new Map<string, number>();
  for (const t of s.tx) {
    if (t.kind !== 'checkin' || !t.countsTowardCapacity) continue;
    const [h, m] = fmt.format(new Date(t.at)).split(':').map(Number);
    const mm = Math.floor(m / minutes) * minutes;
    const key = `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')}|${h * 60 + mm}`;
    buckets.set(key, (buckets.get(key) ?? 0) + t.count);
  }
  return [...buckets.entries()].map(([k, v]) => ({ label: k.split('|')[0], order: Number(k.split('|')[1]), value: v })).sort((a, b) => a.order - b.order);
}

export function byCategory() {
  const s = db();
  const sm = summaries();
  return s.categories.filter((c) => !c.archived).sort((a, b) => a.sort - b.sort).map((c) => {
    const gs = activeGuests().filter((x) => x.categoryId === c.id);
    return { ...c, invitations: gs.length, allowed: gs.reduce((a, x) => a + x.allowed, 0), checked: gs.reduce((a, x) => a + (sm.get(x.id)?.checkedIn ?? 0), 0) };
  });
}

export function byEmployee() {
  const s = db();
  return s.users.filter((u) => s.tx.some((t) => t.employeeId === u.id && t.kind === 'checkin')).map((u) => ({
    user: u, count: s.tx.filter((t) => t.employeeId === u.id && t.kind === 'checkin').reduce((a, t) => a + t.count, 0),
  })).sort((a, b) => b.count - a.count);
}

export function scanStats() {
  const ev = db().qrEvents;
  const c = (t: string) => ev.filter((e) => e.type === t).length;
  return { success: db().tx.filter((t) => t.kind === 'checkin' && t.method === 'qr').length + c('scan_success'), duplicate: c('scan_duplicate'), invalid: c('scan_invalid'), revoked: c('scan_revoked'), expired: c('scan_expired'), regenerated: c('regenerated') };
}
