'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, Download, QrCode, RefreshCw, Sparkles, X } from 'lucide-react';
import type { DisplayQrStatus } from '@/lib/types';
import { QrBadge } from '@/components/ui';
import { Modal, Spinner, useToast } from '@/components/client';
import { generateQrAction, logDownloadAction, regenerateQrAction, revokeQrAction } from '@/lib/actions';

type Gen = { dataUrl: string; name: string; code: string; allowed: number };

export function QrPanel({ guestId, code, status, hasActive, generatedInfo, revokeInfo, can, demoPreview, archived }: {
  guestId: string; code: string; status: DisplayQrStatus; hasActive: boolean; generatedInfo: string; revokeInfo: string;
  can: { generate: boolean; regenerate: boolean; revoke: boolean; download: boolean }; demoPreview: boolean; archived: boolean;
}) {
  const [gen, setGen] = useState<Gen | null>(null);
  const [revOpen, setRevOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const doGen = (regen: boolean) => start(async () => {
    if (regen && !confirm('تجديد الرمز يُبطل الرمز الحالي فوراً على كل الأجهزة. متابعة؟')) return;
    const r = regen ? await regenerateQrAction(guestId) : await generateQrAction(guestId);
    if (r.ok) { setGen(r.data!); router.refresh(); } else toast({ tone: 'err', title: r.error });
  });
  const doRevoke = () => start(async () => {
    const r = await revokeQrAction(guestId, reason);
    if (r.ok) { toast({ tone: 'ok', title: 'تم إلغاء الرمز', desc: 'أي مسح لاحق سيُرفض' }); setRevOpen(false); router.refresh(); } else toast({ tone: 'err', title: r.error });
  });

  return (
    <section className="card flex flex-col items-center gap-3">
      <div className="card-h w-full !mb-0"><h3>رمز الدعوة</h3><QrBadge status={status} /></div>
      <div className="p-3 border border-line rounded-[18px] bg-ivory">
        {demoPreview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/qr/${guestId}`} alt={`رمز ${code}`} className="w-[170px] h-[170px] rounded-lg" />
        ) : (
          <div className="w-[170px] h-[170px] rounded-lg flex flex-col items-center justify-center gap-2 text-ink-500 text-xs text-center px-3"><QrCode size={40} color="var(--g)" />{hasActive ? 'أرسل البطاقة من «إرسال الدعوات»' : status === 'revoked' ? 'الرمز ملغى' : 'لا يوجد رمز بعد'}</div>
        )}
      </div>
      <p className="text-xs text-ink-500 text-center leading-6">{revokeInfo || generatedInfo || 'ولّد رمزاً لإرساله للضيف'}{hasActive && <><br />يحمل توكن عشوائياً · المخزَّن hash فقط</>}{demoPreview && <><br /><span className="text-gold-text">معاينة وضع التجربة فقط</span></>}</p>
      {!archived && (
        <div className="grid grid-cols-2 gap-2 w-full">
          {!hasActive && can.generate && <button className="btn btn-sm btn-gold col-span-2" disabled={p} onClick={() => doGen(false)}>{p ? <Spinner /> : <><Sparkles size={15} />توليد رمز</>}</button>}
          {hasActive && can.download && demoPreview && <a className="btn btn-sm btn-pri" href={`/api/qr/${guestId}`} download={`${code}.png`} onClick={() => logDownloadAction(guestId)}><Download size={15} />PNG</a>}
          {hasActive && can.regenerate && <button className="btn btn-sm btn-sec" disabled={p} onClick={() => doGen(true)}><RefreshCw size={15} />تجديد</button>}
          {hasActive && can.revoke && <button className="btn btn-sm btn-dan" onClick={() => setRevOpen(true)}><X size={15} />إلغاء</button>}
        </div>
      )}

      <Modal open={!!gen} onClose={() => setGen(null)} title={`تم توليد الرمز · ${gen?.name}`} sub={`${gen?.code} · ${gen?.allowed} أشخاص`} icon={<Check size={22} />} iconTone="ok" width={620}
        footer={<><button className="btn btn-ghost" onClick={() => setGen(null)}>إغلاق</button>{gen && <a className="btn btn-pri" href={gen.dataUrl} download={`${gen.code}.png`} onClick={() => logDownloadAction(guestId)}><Download size={18} />تنزيل PNG</a>}</>}>
        {gen && <div className="flex flex-wrap gap-5 items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gen.dataUrl} alt="رمز الدعوة" className="w-[200px] h-[200px] rounded-xl border border-line" />
          <div className="flex-1 min-w-[220px] text-[13px] text-ink-600">
            <div className="kv"><span>محتوى الرمز</span><span dir="ltr" className="font-mono text-ink-900">WG1:••••••••</span></div>
            <div className="kv"><span>بيانات شخصية</span><b className="text-ok-text">لا يوجد</b></div>
            <div className="kv"><span>المخزَّن</span><span>HMAC-SHA256</span></div>
            <div className="mt-3 flex gap-2 rounded-xl bg-[#FFFBF2] border border-[#F0E2C2] p-3 leading-6"><AlertTriangle size={17} color="#A86B00" className="flex-none mt-0.5" />البطاقة متاحة دائماً من صفحة «إرسال الدعوات». «تجديد» يُبطل الرمز القديم فوراً.</div>
          </div>
        </div>}
      </Modal>

      <Modal open={revOpen} onClose={() => setRevOpen(false)} title="إلغاء رمز الدعوة؟" sub={code} icon={<AlertTriangle size={22} />} iconTone="err"
        footer={<><button className="btn btn-ghost" onClick={() => setRevOpen(false)}>تراجع</button><button className="btn btn-danf" disabled={p || reason.trim().length < 5} onClick={doRevoke}><X size={18} />إلغاء الرمز</button></>}>
        <p className="text-[13.5px] leading-7 text-ink-600 mb-3">أي مسح لهذا الرمز سيُرفض فوراً على كل الأجهزة. الحضور السابق يبقى محفوظاً.</p>
        <div className="fld"><label htmlFor="rr">السبب <em>*</em></label><textarea id="rr" className="inp" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلاً: أُرسلت الصورة لمجموعة بالخطأ" /></div>
      </Modal>
    </section>
  );
}
