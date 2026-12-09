'use client';
import { useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, ChevronLeft, X } from 'lucide-react';
import { setOnboardingAction } from '@/lib/actions';
import { InstallApp } from '@/components/install-app';

export type Step = { key: string; title: string; desc: string; href: string; cta: string; done: boolean; optional?: boolean; progress?: string };

/** «ابدأ من هون»: the next thing to do, in order, until the wedding is ready. */
export function StartHere({ steps }: { steps: Step[] }) {
  const [p, start] = useTransition();
  const router = useRouter();
  const done = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done);
  const act = (op: Parameters<typeof setOnboardingAction>[0]) => start(async () => { await setOnboardingAction(op); router.refresh(); });
  return (
    <section className="card flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h2 className="disp text-[24px]">ابدأ من هون</h2>
          <p className="text-[13.5px] text-ink-600">{next ? <>الخطوة الجاية: <b>{next.title}</b></> : 'كل شي جاهز للعرس 🤍'}</p>
        </div>
        <span className="num text-[13px] text-ink-500 mt-2">{done} / {steps.length}</span>
        <button className="ibtn !w-8 !h-8" disabled={p} onClick={() => act({ hidden: true })} aria-label="إخفاء القائمة" title="إخفاء"><X size={16} /></button>
      </div>
      <div className="prog"><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol className="flex flex-col">
        {steps.map((s, i) => {
          const isNext = s === next;
          return (
            <li key={s.key} className={`flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-2 py-2.5 border-b border-dashed border-line last:border-0 ${isNext ? '' : 'opacity-90'}`}>
              <span className={`w-7 h-7 rounded-full flex-none flex items-center justify-center text-[13px] font-bold ${s.done ? 'bg-ok text-white' : isNext ? 'bg-navy-900 text-ivory' : 'bg-[#EDE6D6] text-ink-500'}`}>{s.done ? <Check size={15} /> : i + 1}</span>
              <div className="flex-1 min-w-0">
                <b className={`text-[14px] ${s.done ? 'line-through decoration-ink-500/40 text-ink-500' : ''}`}>{s.title}</b>{s.optional && <span className="hint ms-1.5">(اختياري)</span>}{s.progress && <span className="badge b-gd ms-2"><i />{s.progress}</span>}
                {!s.done && <div className="text-[12.5px] text-ink-500 leading-6">{s.desc}</div>}
              </div>
              {!s.done && (
                <div className="flex flex-wrap justify-start sm:justify-end gap-1.5 w-full sm:w-auto ps-10 sm:ps-0">
                  {s.key === 'rehearsal' && <><InstallApp variant="light" /><button className="btn btn-sm btn-ghost" disabled={p} onClick={() => act({ rehearsalDone: true })}><Check size={15} />تمّت</button></>}
                  <Link href={s.href} className={`btn btn-sm ${isNext ? 'btn-pri' : 'btn-sec'}`}>{s.cta}<ChevronLeft size={15} className="ltr:rotate-180" /></Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
