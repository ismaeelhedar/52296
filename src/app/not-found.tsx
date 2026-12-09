import Link from 'next/link';
import { Search } from 'lucide-react';
import { DividerOrn } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-ivory-2 px-6">
      <div className="text-center max-w-[560px] flex flex-col items-center gap-3.5">
        <div className="disp num text-[120px] leading-none text-[#E9DCBC]">404</div>
        <div className="w-[92px] h-[92px] rounded-full bg-gold-tint text-gold-text flex items-center justify-center" style={{ boxShadow: '0 0 0 10px #fff, 0 0 0 11px var(--line)' }}><Search size={40} strokeWidth={1.5} /></div>
        <h1 className="disp text-4xl mt-2.5">الصفحة غير موجودة</h1>
        <p className="text-ink-600 text-[15px] leading-8">ربما تغيّر الرابط أو أُرشفت الدعوة. جرّب البحث عن الضيف بالاسم أو رمز الدعوة.</p>
        <DividerOrn />
        <div className="flex gap-2.5"><Link href="/app" className="btn btn-pri">الصفحة الرئيسية</Link><Link href="/guests" className="btn btn-sec">بحث عن ضيف</Link></div>
      </div>
    </div>
  );
}
