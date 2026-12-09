import Link from 'next/link';
import { Plus, Shield, ShieldCheck } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { ALL_PERMISSIONS } from '@/lib/permissions';
import { PageHead, Progress } from '@/components/ui';
import { createRoleAction } from '@/lib/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الأدوار والصلاحيات' };

export default async function RolesPage() {
  const s = await requirePermission('roles.view');
  const st = db();
  return (
    <>
      <PageHead crumbs={['الإدارة', 'الأدوار والصلاحيات']} title="الأدوار والصلاحيات" desc="الدور مجموعة صلاحيات. القائمة والصفحات والأزرار تُبنى منها، والسيرفر يتحقق في كل عملية." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {st.roles.filter((r) => !r.archived).map((r) => {
          const users = st.users.filter((u) => u.roleId === r.id).length;
          const n = r.isOwner ? ALL_PERMISSIONS.length : r.permissions.length;
          return (
            <Link key={r.id} href={`/roles/${r.id}`} className={`card ${r.isOwner ? 'card-dark' : ''} hover:-translate-y-0.5 transition-transform`}>
              <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-[14px] flex items-center justify-center" style={{ background: r.color + '22', color: r.isOwner ? 'var(--g)' : r.color }}>{r.isOwner ? <ShieldCheck size={21} /> : <Shield size={21} />}</span>
                <div className="flex-1"><b className="text-[17px]">{r.nameAr}</b><div className={`text-[12.5px] ${r.isOwner ? 'text-[#9AA0B4]' : 'text-ink-500'}`}>{r.description}</div></div>{r.isOwner && <span className="badge b-gd">محمي</span>}</div>
              <div className="flex gap-2.5 mt-4">{[[users, 'مستخدمون'], [n, `صلاحية من ${ALL_PERMISSIONS.length}`]].map(([v, l]) => <div key={String(l)} className={`flex-1 rounded-xl p-2.5 ${r.isOwner ? 'bg-white/5' : 'bg-ivory'}`}><b className="num text-xl">{v}</b><div className={`text-xs ${r.isOwner ? 'text-[#9AA0B4]' : 'text-ink-500'}`}>{l}</div></div>)}</div>
              <div className="mt-3"><Progress value={(n / ALL_PERMISSIONS.length) * 100} color={r.isOwner ? 'linear-gradient(90deg,#B8955A,#E6D3A6)' : r.color} track={r.isOwner ? '#FFFFFF14' : undefined} /></div>
            </Link>
          );
        })}
        {s.permissions.has('roles.create') && (
          <form action={createRoleAction} className="card border-dashed flex flex-col gap-2.5 justify-center">
            <div className="flex items-center gap-2.5"><span className="w-10 h-10 rounded-xl bg-gold-tint text-gold-text flex items-center justify-center"><Plus size={20} /></span><b>دور مخصّص</b></div>
            <input name="nameAr" className="inp" placeholder="مثلاً: منسّق الطاولات" required minLength={2} aria-label="اسم الدور" />
            <input name="description" className="inp" placeholder="وصف قصير" aria-label="الوصف" />
            <button className="btn btn-pri">إنشاء وتحديد الصلاحيات</button>
          </form>
        )}
      </div>
      <div className="card bg-ivory flex gap-4 items-center"><ShieldCheck size={24} color="#1F7A4D" /><div className="text-[13.5px] leading-7 text-ink-600"><b className="text-ink-900">قواعد ثابتة:</b> لا أحد يمنح نفسه صلاحيات · لا يمكن حذف أو إيقاف آخر مالك فعّال · دور المالك محمي · كل تغيير يُسجَّل ويُطبَّق فوراً على الجلسات المفتوحة.</div></div>
    </>
  );
}
