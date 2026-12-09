'use client';
import { useMemo, useState } from 'react';
import { Check, Copy, FileArchive, ImageDown, MessageCircle, Search, Share2, Undo2 } from 'lucide-react';
import { personsAr, safeFileName } from '@/lib/invite';
import { downloadBlob, renderCard } from '@/components/invite-card';
import { Spinner } from '@/components/client';
import { useInviteSender, type InviteEvent, type SendKind } from '@/components/invite-actions';

export interface InviteRow {
  id: string; code: string; name: string; phone: string; normalizedPhone: string; allowed: number;
  category: string; token: string | null; hasQr: boolean; invitedAt: string | null; remindedAt: string | null; thankedAt: string | null; attended: number;
}
export type Mode = SendKind;
type Filter = 'all' | 'todo' | 'sent' | 'noqr' | 'nophone';

export function InviteTable({ rows, event, base, mode }: { rows: InviteRow[]; event: InviteEvent; base: string; mode: Mode }) {
  const [filter, setFilter] = useState<Filter>('todo');
  const [q, setQ] = useState('');
  const [zip, setZip] = useState<{ done: number; total: number } | null>(null);
  const sender = useInviteSender(event, base, mode);
  const { busy, card, message, fileName, mark } = sender;

  const ready = (r: InviteRow) => (mode === 'thanks' ? r.attended > 0 : !!r.token);
  const sentAt = (r: InviteRow) => (mode === 'reminder' ? r.remindedAt : mode === 'thanks' ? r.thankedAt : r.invitedAt);
  const L = mode === 'thanks' ? { todo: 'لم يُشكر', sent: 'شُكر', mark: 'تعليم كمشكور', unmark: 'إلغاء علامة «شُكر»' } : mode === 'reminder' ? { todo: 'لم يُذكَّر', sent: 'ذُكِّر', mark: 'تعليم كمُذكَّر', unmark: 'إلغاء علامة «ذُكِّر»' } : { todo: 'جاهزة للإرسال', sent: 'أُرسلت', mark: 'تعليم كمُرسلة', unmark: 'إلغاء علامة «أُرسلت»' };
  const counts = {
    all: rows.length,
    todo: rows.filter((r) => ready(r) && !sentAt(r)).length,
    sent: rows.filter((r) => sentAt(r)).length,
    noqr: rows.filter((r) => !r.hasQr).length,
    nophone: rows.filter((r) => ready(r) && !r.normalizedPhone).length,
  };
  const list = useMemo(() => rows.filter((r) => {
    if (q && !(r.name.includes(q) || r.code.toLowerCase().includes(q.toLowerCase()) || r.phone.replace(/\D/g, '').includes(q.replace(/\D/g, '') || '¤'))) return false;
    if (filter === 'todo') return ready(r) && !sentAt(r);
    if (filter === 'sent') return !!sentAt(r);
    if (filter === 'noqr') return !r.hasQr;
    if (filter === 'nophone') return ready(r) && !r.normalizedPhone;
    return true;
  }), [rows, filter, q, mode]);

  const sendWa = (r: InviteRow) => sender.sendWa(r, !!sentAt(r));
  const shareImage = (r: InviteRow) => sender.shareImage(r, !!sentAt(r));
  const saveImage = (r: InviteRow) => sender.saveImage(r);
  const copyMsg = (r: InviteRow) => sender.copyMsg(r);
  const downloadAll = async () => {
    const targets = rows.filter(ready);
    if (!targets.length) return;
    const JSZip = (await import('jszip')).default;
    const z = new JSZip();
    setZip({ done: 0, total: targets.length });
    try {
      for (let i = 0; i < targets.length; i++) {
        z.file(fileName(targets[i]), await renderCard(card(targets[i])));
        setZip({ done: i + 1, total: targets.length });
      }
      downloadBlob(await z.generateAsync({ type: 'blob' }), `${safeFileName(`بطاقات ${event.groom} و${event.bride}`)}.zip`);
    } finally { setZip(null); }
  };

  const actions = (r: InviteRow) => (mode === 'thanks' ? (
    r.attended > 0 ? (
      <span className="inline-flex flex-wrap justify-end gap-1.5">
        <button className="btn btn-sm !bg-[#1F9D5C] !text-white" onClick={() => sendWa(r)}><MessageCircle size={15} />واتساب</button>
        <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => copyMsg(r)} aria-label="نسخ الرسالة" title="نسخ الرسالة"><Copy size={16} /></button>
        {sentAt(r)
          ? <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => mark(r, false)} aria-label={L.unmark} title={L.unmark}><Undo2 size={16} /></button>
          : <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => mark(r, true)} aria-label={L.mark} title={L.mark}><Check size={16} /></button>}
      </span>
    ) : <span className="hint text-[12.5px]">لم يحضر</span>
  ) :
    <>{r.token ? (
                  <span className="inline-flex flex-wrap justify-end gap-1.5">
                    <button className="btn btn-sm !bg-[#1F9D5C] !text-white" onClick={() => sendWa(r)} title={r.normalizedPhone ? 'فتح محادثة الضيف مع الرسالة والرابط' : 'لا يوجد رقم: اختر المحادثة في واتساب'}><MessageCircle size={15} />واتساب</button>
                    <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" disabled={busy === r.id} onClick={() => shareImage(r)} aria-label="مشاركة صورة البطاقة" title="مشاركة صورة البطاقة (من الموبايل إلى واتساب مباشرة)">{busy === r.id ? <Spinner /> : <Share2 size={16} />}</button>
                    <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" disabled={busy === r.id} onClick={() => saveImage(r)} aria-label="تنزيل البطاقة" title="تنزيل البطاقة"><ImageDown size={16} /></button>
                    <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => copyMsg(r)} aria-label="نسخ الرسالة" title="نسخ الرسالة مع الرابط"><Copy size={16} /></button>
                    {sentAt(r)
                      ? <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => mark(r, false)} aria-label={L.unmark} title={L.unmark}><Undo2 size={16} /></button>
                      : <button className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" onClick={() => mark(r, true)} aria-label={L.mark} title={L.mark}><Check size={16} /></button>}
                  </span>
                ) : !r.hasQr ? <a className="btn btn-sm btn-sec" href={`/guests/${r.id}`}>توليد رمز</a>
                  : <a className="btn btn-sm btn-sec" href={`/guests/${r.id}`} title="هذا الرمز وُلّد بنسخة قديمة. جدّده لإرسال بطاقة">تجديد الرمز</a>}</>
  );
  const status = (r: InviteRow) => (mode === 'thanks' ? (r.attended > 0 ? (sentAt(r) ? <span className="badge b-ok"><i />{L.sent}</span> : <span className="badge b-gd"><i />حضر {r.attended}</span>) : <span className="badge b-mu"><i />لم يحضر</span>) : !r.hasQr ? <span className="badge b-er"><i />بدون رمز</span> : !r.token ? <span className="badge b-wa"><i />جدّد الرمز</span>
    : sentAt(r) ? <span className="badge b-ok"><i />{L.sent}</span> : <span className="badge b-gd"><i />{mode === 'reminder' ? L.todo : 'جاهزة'}</span>);

  const sample = rows.find(ready);
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {([['todo', L.todo, 'b-gd'], ['sent', L.sent, 'b-ok'], ['nophone', 'بدون هاتف', 'b-wa'], ['noqr', 'بدون رمز', 'b-er'], ['all', 'الكل', 'b-mu']] as const).map(([k, l, cls]) => (
          <button key={k} onClick={() => setFilter(k)} className="card !py-3.5 !px-4 text-start" style={{ borderColor: filter === k ? 'var(--g)' : undefined }}>
            <span className={`badge ${cls}`}><i />{l}</span><b className="num block text-[26px] mt-2">{counts[k]}</b>
          </button>
        ))}
      </div>

      <section className="card !p-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-4 border-b border-line">
          <div className="relative flex-1 min-w-[220px]"><Search size={17} className="absolute top-3 start-3.5 text-ink-500" />
            <input className="inp ps-10" placeholder="ابحث بالاسم أو الرمز أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <button className="btn btn-sec" disabled={!!zip || !counts.all || !rows.some(ready)} onClick={downloadAll}>
            {zip ? <><Spinner />{zip.done} / {zip.total}</> : <><FileArchive size={18} />تنزيل كل البطاقات (ZIP)</>}
          </button>
        </div>
        {/* phones: one card per guest */}
        <div className="md:hidden flex flex-col divide-y divide-line">
          {list.map((r) => (
            <div key={r.id} className="p-4 flex flex-col gap-2.5">
              <div className="flex items-start gap-2"><div className="flex-1 min-w-0"><b className="block truncate">{r.name}</b>
                <div className="text-xs text-ink-500"><span className="font-mono">{r.code}</span> · {personsAr(r.allowed)}{r.phone && <> · <span dir="ltr">{r.phone}</span></>}</div></div>{status(r)}</div>
              <div className="flex justify-end">{actions(r)}</div>
            </div>
          ))}
          {!list.length && <p className="text-center py-10 text-ink-500">لا يوجد ضيوف في هذا القسم</p>}
        </div>
        <div className="hidden md:block overflow-x-auto"><table className="tbl min-w-[860px]"><thead><tr><th>الضيف</th><th>الهاتف</th><th>العدد</th><th>الحالة</th><th className="text-end">إرسال</th></tr></thead><tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td><a href={`/guests/${r.id}`}><div className="font-semibold">{r.name}</div><div className="text-xs text-ink-500"><span className="font-mono">{r.code}</span>{r.category && ` · ${r.category}`}</div></a></td>
              <td className="num text-[13px]" dir="ltr" style={{ textAlign: 'end' }}>{r.phone || <span className="hint">—</span>}</td>
              <td className="num">{r.allowed}</td>
              <td>{status(r)}</td>
              <td className="text-end">{actions(r)}</td>
            </tr>
          ))}
          {!list.length && <tr><td colSpan={5} className="text-center py-10 text-ink-500">لا يوجد ضيوف في هذا القسم</td></tr>}
        </tbody></table></div>
      </section>

      {sample && (
        <section className="card flex flex-col gap-2"><h3 className="font-semibold flex items-center gap-2"><MessageCircle size={18} className="text-[#1F9D5C]" />شكل الرسالة</h3>
          <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] font-sans text-[14px] leading-7 bg-[#E7F6EC] border border-[#CBEBD6] rounded-2xl p-4 max-w-[520px]">{message(sample)}</pre>
          <p className="hint text-[12.5px]">على الموبايل: زر <Share2 size={13} className="inline" /> يرسل صورة البطاقة نفسها إلى واتساب. زر «واتساب» يفتح محادثة الضيف والرسالة جاهزة مع الرابط، فقط اضغط إرسال.</p>
        </section>
      )}
    </>
  );
}
