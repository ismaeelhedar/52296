import { getSession } from '@/lib/session';
import { db, logActivity, mutate } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { csvCell } from '@/lib/normalize';
import { fmtDateTime, METHOD_LABEL, QR_LABEL } from '@/lib/format';

const NEED: Record<string, string> = { guests: 'guests.export', attendance: 'attendance.export', activity: 'activity.export', qr: 'qr.export', report: 'reports.export' };

export async function GET(req: Request, ctx: { params: Promise<{ kind: string }> }) {
  return mutate(() => handle(req, ctx));
}

async function handle(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const s = await getSession();
  if (!s) return new Response('Unauthorized', { status: 401 });
  const need = NEED[kind];
  if (!need) return new Response('Not found', { status: 404 });
  if (!s.permissions.has(need)) return new Response('Forbidden', { status: 403 });
  const st = db();
  const sm = summaries();
  const cat = (id: string) => st.categories.find((c) => c.id === id)?.nameAr ?? '';
  const user = (id: string) => st.users.find((u) => u.id === id)?.fullName ?? '';
  const guest = (id: string) => st.guests.find((g) => g.id === id);
  let rows: unknown[][] = [];
  if (kind === 'guests' || kind === 'qr' || kind === 'report') {
    rows = [['code', 'name', 'phone', 'category', 'allowed', 'checked_in', 'remaining', 'qr_status'], ...st.guests.filter((g) => !g.archivedAt).map((g) => {
      const x = sm.get(g.id)!;
      return [g.code, g.fullName, s.permissions.has('guests.view') ? g.phone : '', cat(g.categoryId), g.allowed, x.checkedIn, x.remaining, QR_LABEL[x.display].ar];
    })];
  } else if (kind === 'attendance') {
    rows = [['tx', 'guest_code', 'guest', 'count', 'method', 'employee', 'status', 'reason', 'at'], ...st.tx.map((t) => [t.code, guest(t.guestId)?.code, guest(t.guestId)?.fullName, t.count, METHOD_LABEL[t.method], user(t.employeeId), t.status, t.reason ?? '', fmtDateTime(t.at)])];
  } else if (kind === 'activity') {
    rows = [['at', 'user', 'action', 'module', 'entity', 'details'], ...st.activity.map((a) => [fmtDateTime(a.at), user(a.actorId), a.action, a.module, a.entityId, JSON.stringify(a.meta)])];
  }
  logActivity(s.user.id, `${kind}.exported`, kind, 'export', '-', { rows: rows.length - 1 });
  const csv = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n');
  return new Response(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${kind}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
}
