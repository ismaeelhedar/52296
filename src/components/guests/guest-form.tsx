'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertTriangle, Check, Eye, Info, Minus, Plus, QrCode, User, Users } from 'lucide-react';
import { Modal, Spinner, useToast, useUnsavedGuard } from '@/components/client';
import { Crest, DividerOrn } from '@/components/ui';
import { checkDuplicatesAction, saveGuestAction } from '@/lib/actions';

type Cat = { id: string; nameAr: string; color: string };
type Initial = { id?: string; fullName: string; phone: string; categoryId: string; allowed: number; notes: string; internalRef: string; checkedIn?: number };
type Dup = { id: string; name: string; code: string; allowed: number; phone: string; samePhone: boolean; sim: number };

export function GuestForm({ cats, initial, maxAllowed, canGenerate, monogram }: { cats: Cat[]; initial: Initial; maxAllowed: number; canGenerate: boolean; monogram: string }) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dups, setDups] = useState<Dup[] | null>(null);
  const [created, setCreated] = useState<{ id: string; code: string; name: string; qr?: { dataUrl: string } } | null>(null);
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useToast();
  const router = useRouter();
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  useUnsavedGuard(dirty && !created);
  const set = <K extends keyof Initial>(k: K, val: Initial[K]) => setV((x) => ({ ...x, [k]: val }));
  const changed = (k: keyof Initial) => !!initial.id && String(v[k]) !== String(initial[k]);
  const min = Math.max(1, initial.checkedIn ?? 0);

  const submit = (force = false) => start(async () => {
    const e: Record<string, string> = {};
    if (v.fullName.trim().length < 2) e.fullName = 'الاسم مطلوب';
    if (!v.categoryId) e.categoryId = 'اختر الفئة';
    if (v.allowed < min || v.allowed > maxAllowed) e.allowed = `العدد بين ${min} و ${maxAllowed}`;
    setErrors(e);
    if (Object.keys(e).length) return;
    if (!initial.id && !force) {
      const d = await checkDuplicatesAction(v.fullName, v.phone);
      if (d.ok && d.data!.length) { setDups(d.data!); return; }
    }
    const fd = new FormData(formRef.current!);
    fd.set('allowed', String(v.allowed));
    fd.set('categoryId', v.categoryId);
    if (force) fd.set('force', '1');
    const res = await saveGuestAction(fd);
    if (!res.ok) {
      if (res.code === 'DUPLICATE') { const d = await checkDuplicatesAction(v.fullName, v.phone); if (d.ok) setDups(d.data!); return; }
      toast({ tone: 'err', title: 'لم يتم الحفظ', desc: res.error });
      if (res.error.includes('هاتف')) setErrors({ phone: res.error });
      return;
    }
    setDups(null);
    if (initial.id) { toast({ tone: 'ok', title: 'تم حفظ التعديلات' }); router.push(`/guests/${initial.id}`); router.refresh(); return; }
    setCreated(res.data!);
    router.refresh();
  });

  return (
    <form ref={formRef} onSubmit={(e) => { e.preventDefault(); submit(); }} className="grid gap-4 xl:grid-cols-[1fr_360px]">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <section className="card flex flex-col gap-5">
        <div className="flex items-center gap-2.5"><span className="w-[34px] h-[34px] rounded-[10px] bg-gold-tint text-gold-text flex items-center justify-center"><User size={17} /></span><h3 className="font-semibold">بيانات الضيف</h3></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="fld"><label htmlFor="fullName">الاسم الكامل <em>*</em>{changed('fullName') && <span className="badge b-gd ms-2">تم التعديل</span>}</label>
            <input id="fullName" name="fullName" className="inp" value={v.fullName} onChange={(e) => set('fullName', e.target.value)} aria-invalid={!!errors.fullName} placeholder="مثلاً: عائلة الأحمد" />
            {errors.fullName ? <div className="ferr">{errors.fullName}</div> : <div className="hint">يمكن كتابة اسم شخص أو «عائلة …»</div>}</div>
          <div className="fld"><label htmlFor="phone">رقم الهاتف {changed('phone') && <span className="badge b-gd ms-2">تم التعديل</span>}</label>
            <input id="phone" name="phone" className="inp num" dir="ltr" style={{ textAlign: 'start' }} value={v.phone} onChange={(e) => set('phone', e.target.value)} aria-invalid={!!errors.phone} placeholder="0944 123 456" inputMode="tel" />
            {errors.phone ? <div className="ferr">{errors.phone}</div> : <div className="hint">يُحفظ بصيغة دولية +963</div>}</div>
        </div>
        <div className="fld"><label>الفئة <em>*</em></label>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="الفئة">
            {cats.map((c) => (
              <button type="button" role="radio" aria-checked={v.categoryId === c.id} key={c.id} onClick={() => set('categoryId', c.id)} className={`chip ${v.categoryId === c.id ? 'on' : ''}`}>
                <i className="w-2 h-2 rounded-[2px]" style={{ background: c.color }} />{c.nameAr}</button>
            ))}
            <Link href="/guests/categories" className="chip border-dashed"><Plus size={14} />فئة جديدة</Link>
          </div>{errors.categoryId && <div className="ferr">{errors.categoryId}</div>}</div>
        <hr className="border-line" />
        <div className="flex items-center gap-2.5"><span className="w-[34px] h-[34px] rounded-[10px] bg-gold-tint text-gold-text flex items-center justify-center"><Users size={17} /></span><h3 className="font-semibold">تفاصيل الدعوة</h3></div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="fld"><label htmlFor="allowed">عدد الأشخاص المسموح لهم <em>*</em>{changed('allowed') && <span className="badge b-gd ms-2">كان {initial.allowed}</span>}</label>
            <div className="flex items-center gap-2.5">
              <button type="button" className="ibtn" onClick={() => set('allowed', Math.min(maxAllowed, v.allowed + 1))} aria-label="زيادة"><Plus size={18} /></button>
              <input id="allowed" className="inp !w-[90px] text-center text-xl font-bold num" type="number" min={min} max={maxAllowed} value={v.allowed} onChange={(e) => set('allowed', Number(e.target.value))} aria-invalid={!!errors.allowed} />
              <button type="button" className="ibtn" onClick={() => set('allowed', Math.max(min, v.allowed - 1))} aria-label="إنقاص"><Minus size={18} /></button>
            </div>
            {errors.allowed ? <div className="ferr">{errors.allowed}</div> : <div className="hint">{initial.checkedIn ? `دخل ${initial.checkedIn}، لا يمكن التخفيض لأقل من ذلك` : `الحد الأقصى ${maxAllowed} حسب الإعدادات`}</div>}</div>
          <div className="fld"><label htmlFor="internalRef">مرجع داخلي</label><input id="internalRef" name="internalRef" className="inp" value={v.internalRef} onChange={(e) => set('internalRef', e.target.value)} placeholder="طاولة 12 · جهة العريس" /><div className="hint">اختياري، لا يظهر للموظفين</div></div>
        </div>
        <div className="fld"><label htmlFor="notes">ملاحظات {changed('notes') && <span className="badge b-gd ms-2">تم التعديل</span>}</label><textarea id="notes" name="notes" className="inp" value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="أي تفاصيل تساعد يوم الحفل" /></div>
        <div className="flex flex-wrap gap-2.5 justify-end">
          <button type="button" className="btn btn-ghost" onClick={() => router.back()}>إلغاء</button>
          <button className="btn btn-pri" disabled={pending}>{pending ? <Spinner /> : <><Check size={18} />{initial.id ? 'حفظ التغييرات' : 'حفظ الضيف'}</>}</button>
        </div>
      </section>
      <aside className="flex flex-col gap-4">
        <div className="card card-dark text-center flex flex-col items-center gap-2.5 py-7">
          <span className="text-xs tracking-[.2em] text-gold">معاينة الدعوة</span><Crest size={64} text={monogram} />
          <div className="disp text-[28px]">{v.fullName || 'اسم الضيف'}</div><DividerOrn width={140} />
          <div className="flex gap-4 text-[13px] text-[#C9CCD6]"><span>{cats.find((c) => c.id === v.categoryId)?.nameAr ?? '—'}</span><span>·</span><span className="num">{v.allowed} أشخاص</span></div>
          <div className="mt-1.5 w-[120px] h-[120px] rounded-2xl border border-dashed border-gold/50 flex flex-col items-center justify-center gap-1.5 text-[#9AA0B4] text-xs"><QrCode size={30} color="var(--g)" />{initial.id ? 'الرمز في صفحة الضيف' : 'يُولَّد بعد الحفظ'}</div>
        </div>
        <div className="card text-[13px] leading-7 text-ink-600"><div className="flex gap-2 items-center text-ink-900 font-semibold mb-1"><Info size={17} color="var(--gt)" />قبل الحفظ</div>نتحقق من التكرار بالهاتف والاسم المشابه. الرمز يحمل توكن عشوائياً فقط، ولا يحتوي أي بيانات شخصية.</div>
      </aside>

      <Modal open={!!dups} onClose={() => setDups(null)} title="تكرار محتمل" sub="وجدنا ضيوفاً يشبهون هذا الضيف. راجع قبل المتابعة." icon={<AlertTriangle size={22} />} iconTone="warn"
        footer={<>{dups?.[0] && <Link href={`/guests/${dups[0].id}`} className="btn btn-sec"><Eye size={18} />فتح الضيف الموجود</Link>}<button type="button" className="btn btn-ghost" onClick={() => setDups(null)}>إلغاء</button><button type="button" className="btn btn-gold" disabled={pending} onClick={() => submit(true)}><Plus size={18} />إضافة على أي حال</button></>}>
        <div className="flex flex-col gap-2.5">
          {dups?.map((d) => (
            <div key={d.id} className={`rounded-2xl p-3.5 flex items-center gap-3 border ${d.samePhone ? 'border-[#EBD3A3] bg-[#FFFBF2]' : 'border-line'}`}>
              <div className="flex-1"><b>{d.name}</b><div className="text-xs text-ink-500 font-mono">{d.code} · {d.allowed} أشخاص</div></div>
              <div className="text-end">{d.samePhone ? <span className="badge b-wa"><i />نفس الهاتف</span> : <span className="badge b-mu"><i />اسم مشابه {d.sim}%</span>}<div className="num text-xs text-ink-500 mt-1" dir="ltr">{d.phone}</div></div>
            </div>
          ))}
          <p className="text-[12.5px] text-ink-500 leading-6">المتابعة تُسجَّل في سجل النشاط. يمكنك فتح الضيف الموجود وتعديل عدده بدلاً من إضافة دعوة جديدة.</p>
        </div>
      </Modal>

      <Modal open={!!created} onClose={() => router.push('/guests')} title={`تمت إضافة ${created?.name ?? ''}`} sub={`${created?.code ?? ''}${created?.qr ? ' · بطاقته جاهزة للإرسال' : ''}`} icon={<Check size={22} />} iconTone="ok" width={520}
        footer={<>
          <button type="button" className="btn btn-ghost" onClick={() => router.push(`/guests/${created!.id}`)}>فتح الضيف</button>
          {created?.qr && <Link className="btn btn-sec" href="/invitations">إرسال الدعوة</Link>}
          <button type="button" className="btn btn-pri" onClick={() => { setCreated(null); setV({ ...initial }); setErrors({}); setTimeout(() => document.getElementById('fullName')?.focus(), 50); }}><Plus size={18} />إضافة ضيف آخر</button>
        </>}>
        <p className="text-[14px] text-ink-600 leading-7">{created?.qr ? 'تم توليد رمز الدخول تلقائياً. أرسل البطاقة متى شئت من صفحة «إرسال الدعوات».' : 'تمت الإضافة. لا تملك صلاحية توليد الرموز، سيولّدها المالك.'}</p>
      </Modal>
    </form>
  );
}
