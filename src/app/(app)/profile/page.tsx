import { Lock } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { ALL_PERMISSIONS } from '@/lib/permissions';
import { fmtDateTime } from '@/lib/format';
import { Avatar, Badge, PageHead } from '@/components/ui';
import { ProfileForm } from './profile-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'ملفي الشخصي' };

export default async function Profile() {
  const s = await requirePermission('profile.view');
  return (
    <>
      <PageHead crumbs={['النظام', 'ملفي الشخصي']} title="ملفي الشخصي" desc="معلوماتك وتفضيلاتك وأمان حسابك" />
      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        <section className="card flex flex-col items-center gap-2.5 text-center py-7">
          <Avatar name={s.user.fullName} id={s.user.id} size={110} gold />
          <div className="disp text-[26px]">{s.user.fullName}</div><Badge tone="gd" dot={false}>{s.role.nameAr}{s.isOwner ? ' · وصول كامل' : ''}</Badge>
          <div className="w-full text-start mt-3">
            {[['اسم المستخدم', `@${s.user.username}`], ['آخر دخول', s.user.lastActiveAt ? fmtDateTime(s.user.lastActiveAt) : '—'], ['الصلاحيات', `${s.permissions.size} من ${ALL_PERMISSIONS.length}`]].map(([a, b]) => <div key={a} className="kv"><span>{a}</span><b className="font-medium text-[13px]" dir="auto">{b}</b></div>)}
          </div>
          <div className="hint flex gap-1.5 items-center mt-1"><Lock size={14} />لا يمكن تغيير دورك من هنا</div>
        </section>
        <ProfileForm name={s.user.fullName} phone={s.user.phone} email={s.user.email} username={s.user.username} canEdit={s.permissions.has('profile.edit')} />
      </div>
    </>
  );
}
