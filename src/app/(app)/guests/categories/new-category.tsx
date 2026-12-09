'use client';
import { useRef, useState, useTransition } from 'react';
import { Plus } from 'lucide-react';
import { createCategoryAction } from '@/lib/actions';
import { useToast } from '@/components/client';

const COLORS = ['#141B2D', '#C8A96A', '#8E6FA8', '#7E9C86', '#C48A86', '#6F84A8'];
export function NewCategory() {
  const [color, setColor] = useState(COLORS[2]);
  const [p, start] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  const toast = useToast();
  return (
    <form ref={ref} className="card border-dashed flex flex-wrap items-end gap-4" action={(fd) => start(async () => {
      fd.set('color', color);
      const r = await createCategoryAction(fd);
      if (r.ok) { toast({ tone: 'ok', title: 'أُضيفت الفئة' }); ref.current?.reset(); } else toast({ tone: 'err', title: r.error });
    })}>
      <div className="flex items-center gap-3 flex-1 min-w-[220px]"><span className="w-11 h-11 rounded-[14px] bg-gold-tint text-gold-text flex items-center justify-center"><Plus size={22} /></span>
        <div><b>فئة جديدة</b><div className="hint text-[13px]">أرشفة الفئة لا تحذف ضيوفها</div></div></div>
      <div className="fld"><label htmlFor="cn">الاسم بالعربية</label><input id="cn" name="nameAr" className="inp" required minLength={2} placeholder="جيران الحي" /></div>
      <div className="fld"><label htmlFor="ce">بالإنجليزية</label><input id="ce" name="nameEn" className="inp" dir="ltr" placeholder="Neighbours" /></div>
      <div className="fld"><label>اللون</label><div className="flex gap-1.5 h-11 items-center" role="radiogroup">{COLORS.map((c) => (
        <button type="button" key={c} role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)} className="w-6 h-6 rounded-lg" style={{ background: c, boxShadow: color === c ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : undefined }} />))}</div></div>
      <button className="btn btn-pri" disabled={p}>إضافة</button>
    </form>
  );
}
