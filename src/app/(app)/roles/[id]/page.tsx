import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { ALL_PERMISSIONS } from '@/lib/permissions';
import { RoleEditor } from './role-editor';

export const dynamic = 'force-dynamic';

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requirePermission('roles.view');
  const st = db();
  const r = st.roles.find((x) => x.id === id);
  if (!r) notFound();
  const users = st.users.filter((u) => u.roleId === r.id).map((u) => ({ id: u.id, name: u.fullName }));
  const locked = r.isOwner || !s.permissions.has('roles.assign_permissions') || (!s.isOwner && s.user.roleId === r.id);
  return (
    <>
      <nav className="text-[12.5px] text-ink-500"><Link href="/roles">الأدوار والصلاحيات</Link> · {r.nameAr}</nav>
      <RoleEditor role={{ id: r.id, nameAr: r.nameAr, description: r.description, color: r.color, isOwner: r.isOwner, permissions: r.isOwner ? ALL_PERMISSIONS : r.permissions }} users={users} locked={locked}
        lockReason={r.isOwner ? 'دور المالك محمي ويملك كل الصلاحيات' : !s.permissions.has('roles.assign_permissions') ? 'لا تملك صلاحية تعديل الأدوار' : 'لا يمكنك تعديل صلاحيات دورك'}
        grantable={s.isOwner ? ALL_PERMISSIONS : [...s.permissions]} />
    </>
  );
}
