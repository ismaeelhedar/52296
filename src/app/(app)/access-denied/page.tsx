import Link from 'next/link';
import { Home, Lock } from 'lucide-react';
import { requireSession } from '@/lib/session';
import { firstAllowedPath } from '@/lib/permissions';
import { DividerOrn } from '@/components/ui';

export const metadata = { title: 'غير مصرّح' };

export default async function AccessDenied({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const s = await requireSession();
  const { need } = await searchParams;
  return (
    <div className="flex-1 flex items-center justify-center py-16">
      <div className="text-center max-w-[560px] flex flex-col items-center gap-3.5">
        <div className="w-[92px] h-[92px] rounded-full bg-gold-tint text-gold-text flex items-center justify-center" style={{ boxShadow: '0 0 0 10px #fff, 0 0 0 11px var(--line)' }}><Lock size={40} strokeWidth={1.5} /></div>
        <h1 className="disp text-4xl mt-2.5">لا تملك صلاحية لهذه الصفحة</h1>
        <p className="text-ink-600 text-[15px] leading-8">{need ? <>هذه الصفحة تتطلب صلاحية <code className="font-mono bg-white border border-line rounded px-1.5" dir="ltr">{need}</code>. </> : null}إذا كنت تحتاجها، اطلبها من المالك.</p>
        <DividerOrn />
        <Link href={firstAllowedPath(s.permissions)} className="btn btn-pri"><Home size={18} />العودة لصفحتي الأولى</Link>
      </div>
    </div>
  );
}
