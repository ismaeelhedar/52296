import { Folder } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { byCategory } from '@/lib/derive';
import { PageHead, Progress } from '@/components/ui';
import { NewCategory } from './new-category';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'فئات الضيوف' };

export default async function Categories() {
  const s = await requirePermission('categories.view');
  const cats = byCategory();
  return (
    <>
      <PageHead crumbs={['إدارة الضيوف', 'الفئات']} title="فئات الضيوف" desc="نظّم الدعوات حسب الجهة، وتابع الحضور لكل فئة" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cats.map((c) => {
          const pct = c.allowed ? (c.checked / c.allowed) * 100 : 0;
          return (
            <section key={c.id} className="card relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-1" style={{ background: c.color }} />
              <div className="flex items-center gap-3"><span className="w-[42px] h-[42px] rounded-[14px] flex items-center justify-center" style={{ background: c.color + '1F', color: c.color }}><Folder size={20} /></span>
                <div className="flex-1"><b className="text-[17px]">{c.nameAr}</b><div className="hint">{c.nameEn}</div></div></div>
              <div className="grid grid-cols-3 gap-2 my-4 text-center">
                {[[c.invitations, 'دعوة'], [c.allowed, 'مسموح'], [c.checked, 'حضروا']].map(([v, l]) => <div key={String(l)} className="bg-ivory rounded-xl p-2.5"><b className="num text-xl">{v}</b><div className="hint">{l}</div></div>)}
              </div>
              <div className="flex justify-between text-[12.5px] text-ink-600 mb-1.5"><span>نسبة الحضور</span><b className="num">{pct.toFixed(0)}%</b></div>
              <Progress value={pct} color={c.color} />
            </section>
          );
        })}
      </div>
      {s.permissions.has('categories.create') && <NewCategory />}
    </>
  );
}
