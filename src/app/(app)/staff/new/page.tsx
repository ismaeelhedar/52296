import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { PageHead } from '@/components/ui';
import { StaffForm } from './staff-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'دعوة موظف' };

export default async function NewStaff() {
  const s = await requirePermission('staff.create');
  const roles = db().roles.filter((r) => !r.archived && (s.isOwner || !r.isOwner)).map((r) => ({ id: r.id, name: r.nameAr, desc: r.description, count: r.isOwner ? 46 : r.permissions.length }));
  return (
    <>
      <PageHead crumbs={['الإدارة', 'الموظفون', 'دعوة موظف']} title="دعوة موظف جديد" desc="يصله بريد لتفعيل الحساب وتعيين كلمة المرور" />
      <StaffForm roles={roles} />
    </>
  );
}
