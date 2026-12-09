import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { fmtDateTime, fmtFullDate } from '@/lib/format';
import { time12 } from '@/lib/invite';
import { PrintButton } from './print-button';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'قائمة الباب للطباعة' };

/**
 * Paper backup for the door: if the internet drops, staff tick guests by hand.
 * Print → "Save as PDF" before the wedding, and print again on the day.
 */
export default async function PrintGuests({ searchParams }: { searchParams: Promise<{ by?: string }> }) {
  await requirePermission('guests.view');
  const { by = 'name' } = await searchParams;
  const st = db();
  const sm = summaries();
  const cat = (id: string) => st.categories.find((c) => c.id === id);
  const guests = st.guests.filter((g) => !g.archivedAt).sort((a, b) =>
    by === 'category' ? (cat(a.categoryId)?.sort ?? 99) - (cat(b.categoryId)?.sort ?? 99) || a.fullName.localeCompare(b.fullName, 'ar') : a.fullName.localeCompare(b.fullName, 'ar'));
  const persons = guests.reduce((a, g) => a + g.allowed, 0);
  const s = st.settings;
  const tail = (p: string) => (p ? '•••' + p.replace(/\D/g, '').slice(-3) : '—');
  let lastGroup = '';
  return (
    <main className="bg-white text-[#111] min-h-screen px-6 py-6 print:p-0">
      <style>{`@page { size: A4; margin: 12mm 10mm; } @media print { .no-print { display: none !important; } thead { display: table-header-group; } tr { break-inside: avoid; } }`}</style>
      <div className="no-print flex flex-wrap items-center gap-2 mb-5">
        <Link href="/guests" className="btn btn-sm btn-ghost"><ChevronRight size={16} className="ltr:rotate-180" />رجوع</Link>
        <Link href="/print/guests?by=name" className={`chip ${by !== 'category' ? 'on' : ''}`}>ترتيب أبجدي</Link>
        <Link href="/print/guests?by=category" className={`chip ${by === 'category' ? 'on' : ''}`}>حسب الفئة</Link>
        <PrintButton />
        <span className="hint text-[12.5px]">اطبعها أو احفظها PDF قبل العرس، واطبعها مرة ثانية يوم العرس لتكون محدّثة.</span>
      </div>
      <header className="flex justify-between items-end border-b-2 border-[#111] pb-2 mb-3">
        <div><h1 className="text-[20px] font-bold">قائمة الباب · {s.weddingName}</h1>
          <div className="text-[12px]">{fmtFullDate(s.date)} · {time12(s.time)}{s.venueName ? ` · ${s.venueName}` : ''}</div></div>
        <div className="text-[12px] text-end">{guests.length} دعوة · {persons} شخصاً<br />طُبعت: {fmtDateTime(new Date().toISOString())}</div>
      </header>
      <table className="w-full text-[12.5px] border-collapse [&_td]:px-2 [&_th]:px-2">
        <thead><tr className="border-b border-[#111] text-start">
          <th className="py-1.5 text-start w-8">#</th><th className="text-start">الاسم</th><th className="text-start w-[72px]">الرمز</th><th className="text-start w-[90px]">الفئة</th>
          <th className="text-start w-[60px]">الهاتف</th><th className="w-[44px]">العدد</th><th className="text-start">دخلوا (ضع علامة لكل شخص)</th><th className="w-[46px]">مسبقاً</th>
        </tr></thead>
        <tbody>
          {guests.map((g, i) => {
            const c = cat(g.categoryId);
            const groupRow = by === 'category' && c?.nameAr !== lastGroup ? (lastGroup = c?.nameAr ?? '', true) : false;
            const already = sm.get(g.id)?.checkedIn ?? 0;
            return [
              groupRow && <tr key={`h-${g.id}`}><td colSpan={8} className="pt-3 pb-1 font-bold text-[13.5px]">{c?.nameAr}</td></tr>,
              <tr key={g.id} className="border-b border-[#ccc]">
                <td className="py-1.5 tabular-nums">{i + 1}</td>
                <td className="font-semibold">{g.fullName}</td>
                <td className="font-mono text-[11px]" dir="ltr" style={{ textAlign: 'start' }}>{g.code}</td>
                <td>{c?.nameAr}</td>
                <td className="tabular-nums" dir="ltr" style={{ textAlign: 'start' }}>{tail(g.phone)}</td>
                <td className="text-center font-bold tabular-nums">{g.allowed}</td>
                <td><span className="inline-flex flex-wrap gap-1">{Array.from({ length: g.allowed }, (_, k) => <span key={k} className={`inline-block w-[15px] h-[15px] border border-[#111] ${k < already ? 'bg-[#111]' : ''}`} />)}</span></td>
                <td className="text-center tabular-nums">{already || ''}</td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
      {!guests.length && <p className="text-center py-10">لا يوجد ضيوف بعد</p>}
      <footer className="mt-4 text-[11px] text-[#555]">المربعات السوداء = دخلوا قبل الطباعة. عند عودة الإنترنت سجّل من دخل على الورق في التطبيق (بحث يدوي) حتى تبقى الأرقام صحيحة.</footer>
    </main>
  );
}
