import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { PageHead } from '@/components/ui';
import { GuestForm } from '@/components/guests/guest-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'إضافة ضيف' };

export default async function NewGuest() {
  const s = await requirePermission('guests.create');
  const st = db();
  const cats = st.categories.filter((c) => !c.archived).map(({ id, nameAr, color }) => ({ id, nameAr, color }));
  return (
    <>
      <PageHead crumbs={['إدارة الضيوف', 'إضافة ضيف']} title="إضافة ضيف جديد" desc="الحقول المميّزة بـ * إلزامية" />
      <GuestForm cats={cats} maxAllowed={st.settings.maxAllowed} canGenerate={s.permissions.has('qr.generate')} monogram={st.settings.monogram}
        initial={{ fullName: '', phone: '', categoryId: cats[0]?.id ?? '', allowed: 2, notes: '', internalRef: '' }} />
    </>
  );
}
