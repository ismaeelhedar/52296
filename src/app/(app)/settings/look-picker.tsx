'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { setLookAction } from '@/lib/actions';
import { DESIGNS, THEMES, type CardDesign, type ThemeId } from '@/lib/theme';
import { Spinner, useToast } from '@/components/client';

/** Colour theme (whole app + cards) and card layout; each click saves immediately. */
export function LookPicker({ theme, design, canEdit }: { theme: ThemeId; design: CardDesign; canEdit: boolean }) {
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const save = (op: { theme?: ThemeId; design?: CardDesign }) => start(async () => {
    const r = await setLookAction(op);
    if (r.ok) router.refresh(); else toast({ tone: 'err', title: r.error });
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="fld"><label className="flex items-center gap-2">ألوان العرس {p && <Spinner />}</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="radiogroup" aria-label="ألوان العرس">
          {Object.values(THEMES).map((t) => (
            <button type="button" role="radio" aria-checked={theme === t.id} key={t.id} disabled={!canEdit || p} onClick={() => save({ theme: t.id })}
              className={`rounded-2xl border-[1.5px] p-2.5 flex flex-col gap-2 text-start ${theme === t.id ? 'border-gold bg-gold-tint' : 'border-line bg-white'}`}>
              <span className="h-12 rounded-xl relative overflow-hidden flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${t.card.bg1}, ${t.card.bg2})`, boxShadow: t.card.light ? 'inset 0 0 0 1px #E2D8C3' : undefined }}>
                <span className="w-6 h-6 rounded-full" style={{ background: t.card.accent }} />
                {theme === t.id && <Check size={16} className="absolute top-1.5 end-1.5" color={t.card.light ? t.card.accent : '#fff'} />}
              </span>
              <b className="text-[13px]">{t.nameAr}</b>
            </button>
          ))}
        </div>
        <div className="hint">تتغيّر ألوان التطبيق وبطاقات الدعوة وصفحة الضيف معاً.</div>
      </div>
      <div className="fld"><label>تصميم البطاقة</label>
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="تصميم البطاقة">
          {DESIGNS.map((d) => (
            <button type="button" role="radio" aria-checked={design === d.id} key={d.id} disabled={!canEdit || p} onClick={() => save({ design: d.id })}
              className={`rounded-2xl border-[1.5px] p-3 text-start ${design === d.id ? 'border-gold bg-gold-tint' : 'border-line bg-white'}`}>
              <b className="text-[13.5px] flex items-center gap-1.5">{design === d.id && <Check size={15} className="text-gold-text" />}{d.nameAr}</b>
              <div className="hint text-[12px] mt-0.5">{d.desc}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
