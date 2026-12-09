import 'server-only';
import type { Session } from '@/lib/types';
import { db, persistent } from '@/lib/store';
import { firstAllowedPath } from '@/lib/permissions';

export function receptionProps(s: Session) {
  const st = db();
  const mine = st.tx.filter((t) => t.employeeId === s.user.id && t.kind === 'checkin');
  const recent = [...mine].sort((a, b) => b.at.localeCompare(a.at)).slice(0, st.settings.recentCount).map((t) => ({ id: t.id, name: st.guests.find((g) => g.id === t.guestId)?.fullName ?? '', count: t.count, at: t.at, method: t.method }));
  return {
    user: { name: s.user.fullName, role: s.role.nameAr, entrance: s.user.entrance },
    wedding: { name: st.settings.weddingName, monogram: st.settings.monogram, venue: st.settings.venueName },
    can: { scan: s.permissions.has('checkin.scan') && s.permissions.has('checkin.confirm'), manual: s.permissions.has('checkin.manual') && s.permissions.has('guests.search'), override: s.permissions.has('checkin.override') && st.settings.overridePolicy, dashboard: firstAllowedPath(s.permissions) !== '/check-in' },
    settings: { autoReturn: st.settings.autoReturn, autoReturnSeconds: st.settings.autoReturnSeconds, haptics: st.settings.haptics, partial: st.settings.partialAttendance },
    recent, todayCount: mine.reduce((a, t) => a + t.count, 0),
    // test payloads only in local development, never on the real event
    demo: !persistent,
    demoSamples: !persistent ? demoSamples() : [],
  };
}

/** DEMO: a few real payloads to try the full flow without printing codes. */
function demoSamples() {
  const st = db();
  const pick = (pred: (g: { allowed: number; ci: number }) => boolean, label: string) => {
    for (const q of st.qr) {
      if (q.status !== 'active' || !q.demoPlainToken) continue;
      const g = st.guests.find((x) => x.id === q.guestId)!;
      if (g.archivedAt) continue;
      const ci = Math.max(0, st.tx.filter((t) => t.guestId === g.id && t.countsTowardCapacity).reduce((a, t) => a + t.count, 0));
      if (pred({ allowed: g.allowed, ci })) return { label, payload: `WG1:${q.demoPlainToken}` };
    }
    return null;
  };
  const rev = st.qr.find((q) => q.status === 'revoked' && q.demoPlainToken);
  return [
    pick(({ allowed, ci }) => ci === 0 && allowed >= 3, 'دعوة جديدة'),
    pick(({ allowed, ci }) => ci > 0 && ci < allowed, 'حضور جزئي'),
    pick(({ allowed, ci }) => ci >= allowed, 'مكتملة'),
    rev ? { label: 'ملغى', payload: `WG1:${rev.demoPlainToken}` } : null,
    { label: 'غير صالح', payload: 'WG1:not-a-real-token-1234567890abcdef' },
  ].filter(Boolean) as { label: string; payload: string }[];
}
