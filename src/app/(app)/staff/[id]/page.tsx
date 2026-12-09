import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { fmtDateTime, fmtTime } from '@/lib/format';
import { Avatar, Badge, Bars, Card } from '@/components/ui';
import { StaffActions } from './staff-actions';

export const dynamic = 'force-dynamic';

export default async function StaffProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requirePermission('staff.view');
  const st = db();
  const u = st.users.find((x) => x.id === id);
  if (!u) notFound();
  const role = st.roles.find((r) => r.id === u.roleId)!;
  const txs = st.tx.filter((t) => t.employeeId === u.id).sort((a, b) => b.at.localeCompare(a.at));
  const acts = st.activity.filter((a) => a.actorId === u.id).slice(0, 6);
  const fmtH = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Damascus', hour: 'numeric', hour12: false });
  const byHour = new Map<string, number>();
  txs.filter((t) => t.kind === 'checkin').forEach((t) => { const h = Number(fmtH.format(new Date(t.at))); const k = `${((h + 11) % 12) + 1}:00`; byHour.set(k, (byHour.get(k) ?? 0) + t.count); });
  const g = (gid: string) => st.guests.find((x) => x.id === gid);
  return (
    <>
      <section className="card flex flex-wrap items-center gap-5">
        <span className="relative"><Avatar name={u.fullName} id={u.id} size={68} />{u.online && <span className="absolute bottom-0.5 end-0.5 w-[15px] h-[15px] rounded-full bg-[#1F9D5C] border-[3px] border-white" />}</span>
        <div className="flex-1 min-w-[260px]"><div className="flex flex-wrap items-center gap-2.5"><h1 className="disp text-[28px]">{u.fullName}</h1>{u.status === 'active' ? <Badge tone="ok">نشط{u.online ? ' · متصل' : ''}</Badge> : <Badge tone="er">موقوف</Badge>}<Badge tone="gd" dot={false}>{role.nameAr}</Badge></div>
          <div className="flex flex-wrap gap-4 text-[13px] text-ink-600 mt-1"><span dir="ltr">@{u.username}</span><span dir="ltr">{u.email}</span><span>{u.entrance}</span><span>آخر نشاط: {u.lastActiveAt ? fmtDateTime(u.lastActiveAt) : '—'}</span></div></div>
        <StaffActions userId={u.id} status={u.status} roleId={u.roleId} self={u.id === s.user.id}
          roles={st.roles.filter((r) => !r.archived && (s.isOwner || !r.isOwner)).map((r) => ({ id: r.id, name: r.nameAr }))}
          can={{ edit: s.permissions.has('staff.edit'), deactivate: s.permissions.has('staff.deactivate'), revoke: s.permissions.has('staff.revoke_sessions') }} />
      </section>
      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Card title={`دخولات ${u.fullName.split(' ')[0]}`} sub={`${txs.length} معاملة`}>
          {txs.slice(0, 10).map((t) => (
            <div key={t.id} className="flex gap-3 py-2 border-b border-dashed border-[#EEE6D5] last:border-0">
              <span className="tdot" style={{ background: t.kind === 'reversal' ? '#A86B00' : '#1F7A4D' }} />
              <div className="flex-1"><b className="text-[13.5px]">{g(t.guestId)?.fullName} · {t.count > 0 ? '+' : ''}{t.count}</b><div className="text-xs text-ink-500">{t.method.toUpperCase()} · {g(t.guestId)?.code} · {t.code}</div></div>
              <span className="num text-[12.5px] text-ink-500">{fmtTime(t.at)}</span>
            </div>
          ))}
          {!txs.length && <p className="hint">لا توجد دخولات</p>}
        </Card>
        <div className="flex flex-col gap-4">
          <Card title="الأداء حسب الساعة">{byHour.size ? <Bars data={[...byHour.entries()].map(([label, value]) => ({ label, value }))} height={130} /> : <p className="hint">—</p>}</Card>
          <Card title="آخر العمليات">{acts.map((a) => <div key={a.id} className="kv"><span className="font-mono text-xs">{a.action}</span><b className="text-[12.5px] font-medium">{fmtDateTime(a.at)}</b></div>)}{!acts.length && <p className="hint">—</p>}</Card>
        </div>
      </div>
    </>
  );
}
