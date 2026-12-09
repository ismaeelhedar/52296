import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { PageHead } from '@/components/ui';
import { Importer } from './importer';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'استيراد الضيوف' };

export default async function ImportPage() {
  await requirePermission('guests.create');
  const st = db();
  return (
    <>
      <PageHead crumbs={['إدارة الضيوف', 'استيراد']} title="استيراد الضيوف" desc="ملف Excel ‎(.xlsx)‎ أو CSV. الأعمدة: الاسم، الهاتف، الفئة، العدد، ملاحظات" />
      <Importer categories={st.categories.filter((c) => !c.archived).map((c) => c.nameAr)} existingPhones={st.guests.map((g) => g.normalizedPhone).filter(Boolean)} maxAllowed={st.settings.maxAllowed} />
    </>
  );
}
