'use client';
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, UserPlus, Zap } from 'lucide-react';
import { saveGuestAction } from '@/lib/actions';
import { Spinner, useToast } from '@/components/client';

/** One line: name, phone, count, category → Enter. The guest is saved with a QR code, ready to invite. */
export function QuickAdd({ cats, maxAllowed }: { cats: { id: string; nameAr: string }[]; maxAllowed: number }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [count, setCount] = useState(2);
  const [cat, setCat] = useState(cats[0]?.id ?? '');
  const [dup, setDup] = useState(false);
  const [p, start] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const router = useRouter();
  const save = (force = false) => start(async () => {
    if (name.trim().length < 2) { nameRef.current?.focus(); return; }
    const fd = new FormData();
    fd.set('fullName', name); fd.set('phone', phone); fd.set('allowed', String(count)); fd.set('categoryId', cat);
    fd.set('notes', ''); fd.set('internalRef', '');
    if (force) fd.set('force', '1');
    const r = await saveGuestAction(fd);
    if (!r.ok) {
      if (r.code === 'DUPLICATE') { setDup(true); return; }
      toast({ tone: 'err', title: 'لم يُحفظ', desc: r.error }); return;
    }
    toast({ tone: 'ok', title: `أُضيف ${r.data!.name}`, desc: r.data!.qr ? 'البطاقة جاهزة للإرسال' : r.data!.code });
    setName(''); setPhone(''); setDup(false);
    router.refresh();
    setTimeout(() => nameRef.current?.focus(), 30);
  });
  return (
    <section className="card !py-3.5 flex flex-col gap-2.5">
      <div className="flex items-center gap-2 text-[13.5px] font-semibold"><Zap size={16} className="text-gold-text" />إضافة سريعة <span className="hint font-normal">اكتب واضغط Enter</span></div>
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input ref={nameRef} className="inp !h-[42px] flex-[2] min-w-[180px]" placeholder="اسم الضيف أو العائلة" value={name} onChange={(e) => { setName(e.target.value); setDup(false); }} aria-label="الاسم" />
        <input className="inp !h-[42px] flex-1 min-w-[140px] num" dir="ltr" inputMode="tel" placeholder="09xx xxx xxx" value={phone} onChange={(e) => { setPhone(e.target.value); setDup(false); }} aria-label="الهاتف" />
        <div className="flex items-center gap-1.5" aria-label="العدد">
          <button type="button" className="ibtn !w-9 !h-9" onClick={() => setCount(Math.min(maxAllowed, count + 1))} aria-label="زيادة"><Plus size={16} /></button>
          <span className="num font-bold w-7 text-center">{count}</span>
          <button type="button" className="ibtn !w-9 !h-9" onClick={() => setCount(Math.max(1, count - 1))} aria-label="إنقاص"><Minus size={16} /></button>
        </div>
        <select className="chip !h-[42px] !pe-8" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="الفئة">{cats.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}</select>
        <button className="btn btn-pri !h-[42px]" disabled={p}>{p ? <Spinner /> : <><UserPlus size={17} />إضافة</>}</button>
      </form>
      {dup && <div className="flex flex-wrap items-center gap-2 text-[13px] rounded-xl bg-[#FFFBF2] border border-[#F0E2C2] px-3 py-2">يوجد ضيف بنفس الهاتف أو اسم مشابه.
        <button type="button" className="btn btn-sm btn-sec" onClick={() => save(true)}>إضافة رغم ذلك</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDup(false)}>إلغاء</button></div>}
    </section>
  );
}
