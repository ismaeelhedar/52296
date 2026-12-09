import Link from 'next/link';
import { Download, QrCode, Search, SquareCheckBig, Undo2 } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { checkedInFor } from '@/lib/derive';
import { fmtDateTime, fmtTime } from '@/lib/format';
import { EmptyState, LinkBtn, PageHead } from '@/components/ui';
import { ScanLine } from 'lucide-react';
import { AttendanceTable, type TxRow } from './attendance-table';
import { AutoRefresh } from '../dashboard/auto-refresh';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'سجلات الحضور' };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ emp?: string; method?: string; cat?: string; q?: string }> }) {
  const s = await requirePermission('attendance.view');
  const sp = await searchParams;
  const st = db();
  const g = (id: string) => st.guests.find((x) => x.id === id)!;
  const u = (id: string) => st.users.find((x) => x.id === id);
  let list = [...st.tx].sort((a, b) => b.at.localeCompare(a.at));
  if (sp.emp) list = list.filter((t) => t.employeeId === sp.emp);
  if (sp.method) list = list.filter((t) => t.method === sp.method);
  if (sp.cat) list = list.filter((t) => g(t.guestId).categoryId === sp.cat);
  if (sp.q) list = list.filter((t) => g(t.guestId).fullName.includes(sp.q!) || g(t.guestId).code.includes(sp.q!.toUpperCase()) || t.code.includes(sp.q!.toUpperCase()));
  const rows: TxRow[] = list.slice(0, 200).map((t) => {
    const gg = g(t.guestId);
    const history = st.tx.filter((x) => x.guestId === t.guestId).sort((a, b) => b.at.localeCompare(a.at)).map((x) => ({ code: x.code, count: x.count, kind: x.kind, method: x.method, at: fmtTime(x.at), who: u(x.employeeId)?.fullName ?? '', reason: x.reason }));
    return { id: t.id, code: t.code, guest: gg.fullName, guestId: gg.id, guestCode: gg.code, allowed: gg.allowed, guestChecked: checkedInFor(gg.id), count: t.count, kind: t.kind, method: t.method,
      time: fmtTime(t.at), full: fmtDateTime(t.at), emp: u(t.employeeId)?.fullName ?? '—', status: t.status, reason: t.reason, device: t.device, idem: t.idempotencyKey.slice(0, 4) + '…' + t.idempotencyKey.slice(-4), history };
  });
  const checkins = st.tx.filter((t) => t.kind === 'checkin');
  const sum = (m: string) => checkins.filter((t) => t.method === m).reduce((a, t) => a + t.count, 0);
  const staff = st.users.filter((x) => st.tx.some((t) => t.employeeId === x.id));
  return (
    <>
      <AutoRefresh seconds={20} />
      <PageHead crumbs={['الاستقبال', 'سجلات الحضور']} title="سجلات الحضور" desc="كل دخول محفوظ كما هو. التصحيح قيد جديد مع سبب، ولا شيء يُمسح."
        actions={s.permissions.has('attendance.export') ? <a className="btn btn-sec" href="/api/export/attendance"><Download size={18} />CSV</a> : undefined} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {[[SquareCheckBig, 'معاملة دخول', checkins.length, 'var(--okb)', 'var(--ok)'], [QrCode, 'أشخاص عبر QR', sum('qr'), 'var(--inb)', 'var(--int)'], [Search, 'يدوي', sum('manual'), 'var(--gl)', 'var(--gt)'], [Undo2, 'تصحيحات · تجاوزات', `${st.tx.filter((t) => t.kind === 'reversal').length} · ${checkins.filter((t) => t.method === 'override').length}`, 'var(--erb)', 'var(--er)']].map(([I, l, v, b, f]) => {
          const Icon = I as typeof Search;
          return <div key={String(l)} className="card !py-3.5 !px-4 flex items-center gap-3"><span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: String(b), color: String(f) }}><Icon size={19} /></span><div><b className="num text-[22px]">{String(v)}</b><div className="hint text-[12.5px]">{String(l)}</div></div></div>;
        })}
      </div>
      <section className="card !p-0 overflow-hidden">
        <form className="flex flex-wrap gap-2 items-center p-4" action="/attendance">
          <input name="q" defaultValue={sp.q} className="inp !h-9 !w-[220px] text-[13px]" placeholder="ضيف، رمز دعوة، أو رقم معاملة" aria-label="بحث" />
          <select name="emp" defaultValue={sp.emp ?? ''} className="chip !pe-8" aria-label="الموظف"><option value="">الموظف: الكل</option>{staff.map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}</select>
          <select name="method" defaultValue={sp.method ?? ''} className="chip !pe-8" aria-label="الطريقة"><option value="">الطريقة: الكل</option><option value="qr">QR</option><option value="manual">يدوي</option><option value="override">تجاوز</option><option value="correction">تصحيح</option></select>
          <select name="cat" defaultValue={sp.cat ?? ''} className="chip !pe-8" aria-label="الفئة"><option value="">الفئة: الكل</option>{st.categories.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}</select>
          <button className="btn btn-sm btn-pri">تطبيق</button>
          {(sp.q || sp.emp || sp.method || sp.cat) && <Link href="/attendance" className="btn btn-sm btn-ghost">مسح</Link>}
          <span className="ms-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold bg-ok-bg text-ok-text"><i className="w-[7px] h-[7px] rounded-full bg-ok" />تحديث مباشر</span>
        </form>
        {st.tx.length === 0
          ? <EmptyState icon={<SquareCheckBig size={36} />} title="ما حدا دخل لسا" desc="أول ما تبلّش الموظفات يمسحوا البطاقات على الباب، كل دخول بيطلع هون مع الوقت واسم الموظفة."
              action={s.permissions.has('checkin.scan') ? <LinkBtn href="/check-in" variant="pri"><ScanLine size={18} />فتح الماسح</LinkBtn> : undefined} />
          : <AttendanceTable rows={rows} canCorrect={s.permissions.has('attendance.correct')} canUndo={s.permissions.has('checkin.undo')} />}
      </section>
    </>
  );
}
