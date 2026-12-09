import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { checkedInFor } from '@/lib/derive';
import { PageHead } from '@/components/ui';
import { GuestForm } from '@/components/guests/guest-form';

export const dynamic = 'force-dynamic';

export default async function EditGuest({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requirePermission('guests.edit');
  const st = db();
  const g = st.guests.find((x) => x.id === id);
  if (!g) notFound();
  const cats = st.categories.filter((c) => !c.archived || c.id === g.categoryId).map(({ id, nameAr, color }) => ({ id, nameAr, color }));
  return (
    <>
      <PageHead crumbs={['إدارة الضيوف', g.fullName, 'تعديل']} title={`تعديل: ${g.fullName}`} desc={`${g.code} · التغييرات تُسجَّل في سجل النشاط`} />
      <GuestForm cats={cats} maxAllowed={st.settings.maxAllowed} canGenerate={s.permissions.has('qr.generate')} monogram={st.settings.monogram}
        initial={{ id: g.id, fullName: g.fullName, phone: g.phone, categoryId: g.categoryId, allowed: g.allowed, notes: g.notes, internalRef: g.internalRef, checkedIn: checkedInFor(g.id) }} />
    </>
  );
}
