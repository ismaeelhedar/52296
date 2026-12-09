'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Edit3, Eye, KeyRound, Minus, Plus, QrCode, Search, Undo2, X } from 'lucide-react';
import { correctAttendanceAction } from '@/lib/actions';
import { Modal, Spinner, useToast } from '@/components/client';

export interface TxRow {
  id: string; code: string; guest: string; guestId: string; guestCode: string; allowed: number; guestChecked: number; count: number; kind: 'checkin' | 'reversal'; method: string;
  time: string; full: string; emp: string; status: 'valid' | 'corrected' | 'reversed'; reason: string | null; device: string; idem: string;
  history: { code: string; count: number; kind: string; method: string; at: string; who: string; reason: string | null }[];
}
const MI: Record<string, { l: string; i: typeof QrCode }> = { qr: { l: 'QR', i: QrCode }, manual: { l: 'يدوي', i: Search }, override: { l: 'تجاوز', i: KeyRound }, correction: { l: 'تصحيح', i: Undo2 } };
const ST = (r: TxRow) => r.kind === 'reversal' ? ['قيد عكسي', 'b-wa'] : r.status === 'corrected' ? ['مُصحَّحة', 'b-mu'] : r.status === 'reversed' ? ['ملغاة', 'b-dk'] : r.method === 'override' ? ['تجاوز بسبب', 'b-er'] : ['ناجحة', 'b-ok'];

export function AttendanceTable({ rows, canCorrect, canUndo }: { rows: TxRow[]; canCorrect: boolean; canUndo: boolean }) {
  const [open, setOpen] = useState<TxRow | null>(null);
  const [fix, setFix] = useState<{ row: TxRow; full: boolean } | null>(null);
  const [n, setN] = useState(0);
  const [reason, setReason] = useState('');
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const effective = (r: TxRow) => r.count + r.history.filter((h) => h.kind === 'reversal').length * 0; // shown as recorded

  const submit = () => start(async () => {
    if (!fix) return;
    const res = await correctAttendanceAction(fix.row.id, fix.full ? 0 : n, reason, fix.full);
    if (res.ok) { toast({ tone: 'ok', title: 'تم التصحيح', desc: `قيد عكسي ${res.data!.code}` }); setFix(null); setOpen(null); setReason(''); router.refresh(); }
    else toast({ tone: 'err', title: res.error });
  });

  return (
    <>
      <ul className="md:hidden flex flex-col divide-y divide-line">
        {rows.map((r) => {
          const M = MI[r.method] ?? MI.qr; const [sl, sc] = ST(r);
          return (
            <li key={r.id}><button type="button" onClick={() => setOpen(r)} className="w-full text-start flex items-center gap-3 px-4 py-3 active:bg-ivory">
              <b className="num text-[18px] w-11 text-center" dir="ltr" style={{ color: r.count < 0 ? 'var(--ert)' : undefined }}>{r.count > 0 ? `+${r.count}` : r.count}</b>
              <div className="flex-1 min-w-0"><b className="block truncate">{r.guest}</b>
                <div className="text-[12px] text-ink-500 flex items-center gap-1.5"><M.i size={13} color="var(--gt)" />{M.l} · <span className="num">{r.time}</span> · {r.emp}</div></div>
              <span className={`badge ${sc}`}><i />{sl}</span>
            </button></li>
          );
        })}
        {rows.length === 0 && <li className="text-center py-10 hint">لا توجد معاملات مطابقة</li>}
      </ul>
      <div className="hidden md:block overflow-x-auto">
        <table className="tbl min-w-[860px]">
          <thead><tr><th>المعاملة</th><th>الضيف</th><th className="text-end">العدد</th><th>الطريقة</th><th>الوقت</th><th>الموظف</th><th>الحالة</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => {
              const M = MI[r.method] ?? MI.qr; const [sl, sc] = ST(r);
              return (
                <tr key={r.id} className={open?.id === r.id ? 'sel' : ''}>
                  <td className="font-mono text-[12.5px] text-ink-500">{r.code}</td>
                  <td><div className="font-semibold">{r.guest}</div><div className="text-xs text-ink-500 font-mono">{r.guestCode}</div></td>
                  <td className="num text-end font-bold text-[15px]" dir="ltr" style={{ color: r.count < 0 ? 'var(--ert)' : undefined }}>{r.count > 0 ? `+${r.count}` : r.count}</td>
                  <td><span className="inline-flex items-center gap-1.5 text-[13px]"><M.i size={15} color="var(--gt)" />{M.l}</span></td>
                  <td className="num text-ink-600">{r.time}</td><td>{r.emp}</td><td><span className={`badge ${sc}`}><i />{sl}</span></td>
                  <td><button className="btn btn-sm btn-ghost" onClick={() => setOpen(r)}><Eye size={15} />تفاصيل</button></td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={8} className="text-center py-10 hint">لا توجد معاملات مطابقة</td></tr>}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-midnight/40" onClick={() => setOpen(null)} />
          <aside className="absolute inset-y-0 end-0 w-full max-w-[520px] bg-white shadow-2xl flex flex-col">
            <div className="px-6 py-5 border-b border-line flex gap-3"><div className="flex-1"><div className="font-mono text-xs text-ink-500">{open.code} · {open.kind === 'reversal' ? 'قيد عكسي' : 'معاملة دخول'}</div><div className="disp text-[26px] mt-0.5">{open.guest}</div>
              <div className="flex gap-2 mt-1.5"><span className={`badge ${ST(open)[1]}`}><i />{ST(open)[0]}</span></div></div>
              <button onClick={() => setOpen(null)} className="text-ink-500 self-start" aria-label="إغلاق"><X size={22} /></button></div>
            <div className="p-6 flex flex-col gap-5 overflow-y-auto flex-1">
              <div className="grid grid-cols-3 gap-2.5 text-center">{[[open.allowed, 'مسموح'], [open.guestChecked, 'الحضور الصحيح'], [Math.max(0, open.allowed - open.guestChecked), 'متبقٍّ']].map(([v, l]) => <div key={String(l)} className="bg-ivory rounded-2xl p-3"><b className="num text-[22px]">{v}</b><div className="hint">{l}</div></div>)}</div>
              <div><b className="text-sm">تفاصيل المعاملة</b>
                {[['العدد المسجّل', `${open.count > 0 ? '+' : ''}${open.count}`], ['الطريقة', MI[open.method]?.l ?? open.method], ['الموظف', open.emp], ['الوقت', open.full], ['الجهاز', open.device], ['مفتاح عدم التكرار', open.idem]].map(([a, b]) => <div key={a} className="kv"><span>{a}</span><b className="font-medium">{b}</b></div>)}
                {open.reason && <div className="kv"><span>السبب</span><b className="font-medium">«{open.reason}»</b></div>}</div>
              <div><b className="text-sm">سجل الضيف الكامل</b>
                {open.history.map((h) => <div key={h.code} className="flex gap-3 py-2"><span className="tdot" style={{ background: h.kind === 'reversal' ? '#A86B00' : '#1F7A4D' }} /><div><b className="text-[13.5px]">{h.kind === 'reversal' ? 'قيد عكسي' : 'دخل'} {h.count > 0 ? '+' : ''}{h.count} · {h.code}</b><div className="text-[12.5px] text-ink-500">{h.who} · {h.at}{h.reason ? ` · «${h.reason}»` : ''}</div></div></div>)}</div>
              <div className="bg-ivory border border-line rounded-2xl p-3.5 text-[13px] leading-7 text-ink-600">المجاميع تحتسب القيد العكسي تلقائياً. الأصل لا يُعدَّل أبداً، ويظهر للتدقيق.</div>
            </div>
            <div className="px-6 py-4 border-t border-line bg-ivory flex flex-wrap gap-2.5">
              {open.kind === 'checkin' && open.status !== 'reversed' && canCorrect && open.count > 1 && <button className="btn btn-sec" onClick={() => { setN(open.count - 1); setFix({ row: open, full: false }); }}><Edit3 size={17} />تصحيح العدد</button>}
              {open.kind === 'checkin' && open.status !== 'reversed' && canUndo && <button className="btn btn-dan" onClick={() => setFix({ row: open, full: true })}><Undo2 size={17} />تراجع كامل</button>}
              <span className="flex-1" /><Link href={`/guests/${open.guestId}`} className="btn btn-pri"><Eye size={17} />فتح الضيف</Link>
            </div>
          </aside>
        </div>
      )}

      <Modal open={!!fix} onClose={() => setFix(null)} title={fix?.full ? `تراجع كامل عن ${fix.row.code}` : `تصحيح المعاملة ${fix?.row.code}`} sub={`${fix?.row.guest} · سُجِّل ${fix?.row.count}`} icon={<Undo2 size={22} />} iconTone={fix?.full ? 'err' : 'gold'}
        footer={<><button className="btn btn-ghost" onClick={() => setFix(null)}>إلغاء</button><button className={`btn ${fix?.full ? 'btn-danf' : 'btn-pri'}`} disabled={p || reason.trim().length < 10} onClick={submit}>{p ? <Spinner /> : 'تأكيد'}</button></>}>
        {fix && !fix.full && (
          <div className="flex items-center gap-4 justify-center bg-ivory rounded-2xl p-4 mb-4">
            <div className="text-center"><div className="hint">المسجّل</div><b className="num text-[34px] text-ink-500 line-through">{effective(fix.row)}</b></div><ChevronLeft size={24} color="var(--g)" className="ltr:rotate-180" />
            <div className="text-center"><div className="hint">الصحيح</div><div className="flex items-center gap-2" dir="ltr"><button className="ibtn !w-9 !h-9" onClick={() => setN(Math.max(1, n - 1))} aria-label="إنقاص"><Minus size={16} /></button><b className="num text-[34px]">{n}</b><button className="ibtn !w-9 !h-9" onClick={() => setN(Math.min(fix.row.count - 1, n + 1))} aria-label="زيادة"><Plus size={16} /></button></div></div>
            <div className="text-center ms-4"><div className="hint">القيد العكسي</div><b className="num text-[34px] text-err-text block" dir="ltr">{n - fix.row.count}</b></div>
          </div>
        )}
        {fix?.full && <p className="text-[13.5px] leading-7 text-ink-600 mb-3">سيُضاف قيد عكسي بكامل العدد ({-fix.row.count}). المعاملة الأصلية تبقى محفوظة بحالة «ملغاة».</p>}
        <div className="fld"><label htmlFor="cr">السبب (إلزامي)</label><textarea id="cr" className="inp" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلاً: الموظفة ضغطت + مرة زائدة، والضيف أكّد العدد" /><div className="hint">10 أحرف على الأقل · يظهر في سجل التدقيق</div></div>
      </Modal>
    </>
  );
}
