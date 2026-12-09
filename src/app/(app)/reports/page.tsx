import Link from 'next/link';
import { Download, Lock } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { byCategory, byEmployee, dashboardStats, scanStats, timeline } from '@/lib/derive';
import { AreaChart, Card, PageHead } from '@/components/ui';
import { PrintButton } from './print-button';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'التقارير' };

export default async function Reports({ searchParams }: { searchParams: Promise<{ i?: string }> }) {
  const s = await requirePermission('reports.view');
  const { i = '15' } = await searchParams;
  const interval = [5, 15, 30, 60].includes(Number(i)) ? Number(i) : 15;
  const k = dashboardStats();
  const tl = timeline(interval);
  const cats = byCategory();
  const emp = byEmployee();
  const sc = scanStats();
  const total = k.byMethod.qr + k.byMethod.manual + k.byMethod.override || 1;
  const qrPct = (k.byMethod.qr / total) * 100, manPct = (k.byMethod.manual / total) * 100;
  return (
    <>
      <PageHead crumbs={['التحليلات', 'التقارير']} title="تقرير الحضور" desc="من المعاملات الحقيقية فقط · يشمل التصحيحات"
        actions={s.permissions.has('reports.export') ? <><a className="btn btn-sec" href="/api/export/report"><Download size={18} />CSV</a><PrintButton /></> : undefined} />
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">
        {[['الدعوات', k.invitations, 'سجل دعوة'], ['المسموح لهم', k.allowed, 'شخصاً'], ['حضروا', k.checked, 'بعد التصحيحات'], ['نسبة الحضور', `${k.pct.toFixed(1)}%`, `${k.noArrival} دعوة بلا حضور`], ['دعوات مكتملة', k.complete, `${k.partial} جزئية`]].map(([l, v, sub]) => (
          <div key={String(l)} className="card !py-3.5 !px-4"><div className="hint text-[12.5px]">{l}</div><b className="num text-2xl">{v}</b><div className="text-xs text-ink-500">{sub}</div></div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card title="منحنى الوصول" sub={`أشخاص كل ${interval} دقيقة`} action={<div className="seg">{[5, 15, 30, 60].map((x) => <Link key={x} href={`/reports?i=${x}`} className={interval === x ? 'on' : ''}>{x === 60 ? 'ساعة' : `${x}د`}</Link>)}</div>}>
          {tl.length > 1 ? <AreaChart values={tl.map((x) => x.value)} labels={tl.filter((_, j) => j % Math.ceil(tl.length / 12) === 0).map((x) => x.label)} height={150} /> : <p className="hint">بيانات غير كافية</p>}
        </Card>
        <Card title="طريقة الدخول">
          <div className="flex items-center gap-5">
            <div className="w-[140px] h-[140px] rounded-full flex items-center justify-center flex-none" style={{ background: `conic-gradient(var(--n900) 0 ${qrPct}%, var(--g) ${qrPct}% ${qrPct + manPct}%, #B23A3A ${qrPct + manPct}% 100%)` }}><div className="w-[100px] h-[100px] rounded-full bg-white flex flex-col items-center justify-center"><b className="num text-2xl">{total}</b><span className="hint">شخصاً</span></div></div>
            <div className="flex-1 flex flex-col gap-2.5 text-[13.5px]">{[['QR', k.byMethod.qr, 'var(--n900)'], ['يدوي', k.byMethod.manual, 'var(--g)'], ['تجاوز (لا يستهلك السعة)', k.byMethod.override, '#B23A3A']].map(([l, v, c]) => <div key={String(l)} className="flex items-center gap-2"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: String(c) }} />{l}<b className="num ms-auto">{v}</b></div>)}</div>
          </div>
        </Card>
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <section className="card !p-0 overflow-hidden"><div className="px-4 pt-4 pb-2 font-semibold">حسب الفئة</div><table className="tbl"><thead><tr><th>الفئة</th><th>دعوات</th><th>مسموح</th><th>حضروا</th><th>%</th></tr></thead>
          <tbody>{cats.map((c) => <tr key={c.id}><td><span className="inline-flex gap-2 items-center"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: c.color }} />{c.nameAr}</span></td><td className="num">{c.invitations}</td><td className="num">{c.allowed}</td><td className="num font-bold">{c.checked}</td><td className="num">{c.allowed ? Math.round((c.checked / c.allowed) * 100) : 0}%</td></tr>)}</tbody></table></section>
        <section className="card !p-0 overflow-hidden"><div className="px-4 pt-4 pb-2 font-semibold">حسب الموظف</div><table className="tbl"><thead><tr><th>الموظف</th><th>المدخل</th><th>أشخاص</th></tr></thead>
          <tbody>{emp.map((e) => <tr key={e.user.id}><td className="font-semibold">{e.user.fullName}</td><td className="text-ink-600">{e.user.entrance}</td><td className="num font-bold">{e.count}</td></tr>)}</tbody></table></section>
        <Card title="تقرير الرموز والمسح">
          <div className="grid grid-cols-2 gap-2.5">{[['مسح ناجح', sc.success, 'b-ok'], ['مسح مكرّر', sc.duplicate, 'b-wa'], ['رمز غير صالح', sc.invalid, 'b-er'], ['رمز ملغى', sc.revoked, 'b-er'], ['رمز منتهي', sc.expired, 'b-mu'], ['رموز مُجدَّدة', sc.regenerated, 'b-gd']].map(([l, v, c]) => <div key={String(l)} className={`rounded-2xl p-3 ${c}`}><div className="text-xs">{l}</div><b className="num text-[22px]">{v}</b></div>)}</div>
          <div className="hint mt-3 flex gap-1.5 items-center"><Lock size={14} />لا تُسجَّل أي رموز نصية في التقارير أو السجلات</div>
        </Card>
      </div>
    </>
  );
}
