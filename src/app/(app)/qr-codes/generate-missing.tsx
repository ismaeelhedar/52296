'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Download, Sparkles } from 'lucide-react';
import { bulkGenerateAction } from '@/lib/actions';
import { Modal, Spinner, useToast } from '@/components/client';

export function GenerateMissing({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<{ code: string; name: string; dataUrl: string }[] | null>(null);
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <>
      <button className="btn btn-gold" disabled={!ids.length} onClick={() => setOpen(true)}><Sparkles size={18} />توليد للدعوات بلا رمز ({ids.length})</button>
      <Modal open={open} onClose={() => { setOpen(false); setDone(null); }} width={720} icon={<Sparkles size={22} />}
        title={done ? `تم توليد ${done.length} رمز` : `توليد رموز لـ ${ids.length} دعوة`} sub={done ? 'نزّل كل صورة الآن' : 'دعوات بلا رمز'}
        footer={done ? <button className="btn btn-pri" onClick={() => { setOpen(false); setDone(null); }}>تم</button> : <>
          <button className="btn btn-ghost" onClick={() => setOpen(false)}>إلغاء</button>
          <button className="btn btn-pri" disabled={p} onClick={() => start(async () => { const r = await bulkGenerateAction(ids); if (r.ok) { setDone(r.data!); router.refresh(); } else toast({ tone: 'err', title: r.error }); })}>{p ? <Spinner /> : <><Sparkles size={17} />توليد الآن</>}</button></>}>
        {!done ? (
          <div className="flex gap-2.5 rounded-xl bg-[#FFFBF2] border border-[#F0E2C2] p-3.5 text-[13px] leading-7"><AlertTriangle size={18} color="#A86B00" className="flex-none mt-1" /><span><b>بعد التوليد</b> أرسل البطاقات للضيوف من صفحة «إرسال الدعوات» (واتساب أو صور). كل بطاقة تبقى متاحة لإعادة الإرسال.</span></div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-[55vh] overflow-y-auto">
            {done.map((g) => (
              <a key={g.code} href={g.dataUrl} download={`${g.code}.png`} className="border border-line rounded-2xl p-3 flex flex-col items-center gap-1 hover:bg-ivory">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.dataUrl} alt={g.name} className="w-24 h-24" /><b className="text-xs text-center">{g.name}</b><span className="font-mono text-[11px] text-ink-500">{g.code}</span><span className="text-gold-text text-xs flex items-center gap-1"><Download size={12} />PNG</span>
              </a>))}
          </div>
        )}
      </Modal>
    </>
  );
}
