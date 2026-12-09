import Link from 'next/link';
import { UserPlus } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { relTime } from '@/lib/format';
import { Avatar, Badge, EmptyState, LinkBtn, PageHead } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الموظفون' };

export default async function StaffPage() {
  const s = await requirePermission('staff.view');
  const st = db();
  const cnt = (id: string) => st.tx.filter((t) => t.employeeId === id && t.kind === 'checkin').reduce((a, t) => a + t.count, 0);
  return (
    <>
      <PageHead crumbs={['الإدارة', 'الموظفون']} title="فريق الاستقبال والإدارة" desc="لكل موظف حساب شخصي، ولا يُسمح بحساب مشترك"
        actions={s.permissions.has('staff.create') ? <LinkBtn href="/staff/new" variant="pri"><UserPlus size={18} />دعوة موظف</LinkBtn> : undefined} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[['إجمالي الحسابات', st.users.length], ['متصلون الآن', st.users.filter((u) => u.online && u.status === 'active').length], ['دخولات سجّلها الفريق', st.tx.filter((t) => t.kind === 'checkin').reduce((a, t) => a + t.count, 0)], ['حسابات موقوفة', st.users.filter((u) => u.status !== 'active').length]].map(([l, v]) => (
          <div key={String(l)} className="card !py-3.5 !px-4"><div className="hint text-[12.5px]">{l}</div><b className="num text-2xl">{v}</b></div>
        ))}
      </div>
      <section className="card !p-0 overflow-hidden">
      <ul className="md:hidden flex flex-col divide-y divide-line">{st.users.map((u) => {
        const r = st.roles.find((x) => x.id === u.roleId)!;
        return (
          <li key={u.id}><Link href={`/staff/${u.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-ivory">
            <span className="relative"><Avatar name={u.fullName} id={u.id} size={40} />{u.online && u.status === 'active' && <span className="absolute bottom-0 end-0 w-[11px] h-[11px] rounded-full bg-[#1F9D5C] border-2 border-white" />}</span>
            <div className="flex-1 min-w-0"><b className="block truncate">{u.fullName}</b><div className="text-[12px] text-ink-500">{r.nameAr} · <span className="num">{cnt(u.id)}</span> دخول</div></div>
            {u.status !== 'active' ? <Badge tone="er">موقوف</Badge> : u.online ? <Badge tone="ok">متصل</Badge> : <Badge tone="in">نشط</Badge>}
          </Link></li>
        );
      })}</ul>
      <div className="hidden md:block overflow-x-auto"><table className="tbl min-w-[820px]">
        <thead><tr><th>الموظف</th><th>الدور</th><th>الحالة</th><th>المدخل</th><th>دخولات اليوم</th><th>آخر نشاط</th></tr></thead>
        <tbody>{st.users.map((u) => {
          const r = st.roles.find((x) => x.id === u.roleId)!;
          return (
            <tr key={u.id}>
              <td><Link href={`/staff/${u.id}`} className="flex items-center gap-3"><span className="relative"><Avatar name={u.fullName} id={u.id} size={40} />{u.online && u.status === 'active' && <span className="absolute bottom-0 end-0 w-[11px] h-[11px] rounded-full bg-[#1F9D5C] border-2 border-white" />}</span>
                <div><div className="font-semibold">{u.fullName}</div><div className="text-xs text-ink-500" dir="ltr">@{u.username}</div></div></Link></td>
              <td><Badge tone="gd" dot={false}>{r.nameAr}</Badge></td>
              <td>{u.status !== 'active' ? <Badge tone="er">موقوف</Badge> : u.online ? <Badge tone="ok">نشط · متصل</Badge> : <Badge tone="in">نشط</Badge>}</td>
              <td className="text-ink-600">{u.entrance}</td><td className="num font-bold">{cnt(u.id)}</td><td className="text-ink-500 text-[12.5px]">{u.online ? 'الآن' : relTime(u.lastActiveAt)}</td>
            </tr>
          );
        })}</tbody></table></div></section>
      {st.users.length === 1 && <section className="card !p-0"><EmptyState icon={<UserPlus size={34} />} title="ضيف فريق الاستقبال" desc="حساب لكل موظفة بكلمة مرور. بيشوفوا الماسح والبحث اليدوي بس، وبيقدروا يثبّتوه على موبايلاتهن."
        action={s.permissions.has('staff.create') ? <LinkBtn href="/staff/new" variant="pri"><UserPlus size={18} />إضافة موظفة</LinkBtn> : undefined} /></section>}
    </>
  );
}
