import { requirePermission } from '@/lib/session';
import { receptionProps } from '@/components/reception/data';
import { ManualSearch } from '@/components/reception/manual';

export const metadata = { title: 'بحث يدوي' };

export default async function ManualPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await requirePermission('checkin.manual');
  if (!s.permissions.has('guests.search')) return <div className="p-8 text-ivory">تحتاج صلاحية البحث عن الضيوف.</div>;
  const { q } = await searchParams;
  return <ManualSearch {...receptionProps(s)} initialQuery={q?.slice(0, 60)} />;
}
