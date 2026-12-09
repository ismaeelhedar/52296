'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, RefreshCw, ScanLine, Search, SwitchCamera, X, Zap } from 'lucide-react';
import type { ScanResult } from '@/lib/types';
import { validateScanAction } from '@/lib/actions';
import { ConfirmFlow, OfflineBanner, RecentList, RejectScreen, RHeader, RMenu, useOnline, vibrate, type ReceptionProps } from './flow';

type Phase = 'idle' | 'explain' | 'starting' | 'scanning' | 'denied' | 'validating' | 'result';
type Html5QrcodeT = import('html5-qrcode').Html5Qrcode;

const READER_ID = 'qr-reader';

export function Scanner(p: ReceptionProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [menu, setMenu] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState('');
  const [torch, setTorch] = useState(false);
  const [cams, setCams] = useState<{ id: string; label: string }[]>([]);
  const [camIdx, setCamIdx] = useState(0);
  const [paste, setPaste] = useState('');
  const online = useOnline();
  const qr = useRef<Html5QrcodeT | null>(null);
  const lastRead = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const busy = useRef(false);

  const stop = useCallback(async () => {
    const q = qr.current;
    qr.current = null;
    if (q) { try { if (q.isScanning) await q.stop(); q.clear(); } catch { /* already stopped */ } }
    setTorch(false);
  }, []);

  useEffect(() => () => { void stop(); }, [stop]);

  const validate = useCallback(async (payload: string) => {
    if (busy.current) return;
    busy.current = true;
    await stop();
    setPhase('validating');
    try {
      const r = await validateScanAction(payload);
      if (r.ok) {
        setResult(r.data!);
        vibrate(p.settings.haptics, r.data!.status === 'valid' ? 'ok' : r.data!.status === 'fully_used' ? 'warn' : 'err');
        setPhase('result');
      } else { setError(r.error); setPhase('idle'); }
    } catch {
      setError('تعذّر الاتصال بالسيرفر. تحقّق من الإنترنت وأعد المسح.');
      setPhase('idle');
    } finally { busy.current = false; }
  }, [stop, p.settings.haptics]);

  const start = useCallback(async (deviceIdx = camIdx) => {
    setError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) { setError('الكاميرا تحتاج اتصالاً آمناً HTTPS.'); return; }
    setPhase('starting');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      let list = cams;
      if (!list.length) {
        try { list = (await Html5Qrcode.getCameras()).map((c) => ({ id: c.id, label: c.label })); setCams(list); } catch { list = []; }
      }
      const q = new Html5Qrcode(READER_ID, { verbose: false });
      qr.current = q;
      const back = list.findIndex((c) => /back|rear|environment|خلف/i.test(c.label));
      const idx = deviceIdx || (back >= 0 ? back : 0);
      setCamIdx(idx);
      const source = list[idx]?.id ? { deviceId: { exact: list[idx].id } } : { facingMode: 'environment' };
      await q.start(source as MediaTrackConstraints, { fps: 10, qrbox: (w: number, h: number) => { const s = Math.floor(Math.min(w, h) * 0.7); return { width: s, height: s }; } },
        (text) => {
          const now = Date.now();
          if (text === lastRead.current.text && now - lastRead.current.at < 3000) return; // ignore same code for 3s
          lastRead.current = { text, at: now };
          void validate(text);
        }, () => { /* frame without a code */ });
      setPhase('scanning');
    } catch (e) {
      await stop();
      const msg = String((e as Error)?.message ?? e);
      if (/NotAllowed|Permission|denied/i.test(msg)) setPhase('denied');
      else { setError('تعذّر تشغيل الكاميرا. جرّب كاميرا أخرى أو البحث اليدوي.'); setPhase('idle'); }
    }
  }, [cams, camIdx, stop, validate]);

  const toggleTorch = async () => {
    try {
      await qr.current?.applyVideoConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] } as MediaTrackConstraints);
      setTorch(!torch);
    } catch { setError('الفلاش غير مدعوم على هذا الجهاز'); }
  };
  const switchCam = async () => {
    if (cams.length < 2) return;
    const n = (camIdx + 1) % cams.length;
    await stop();
    void start(n);
  };
  const reset = useCallback(() => { setResult(null); setPhase('idle'); setError(''); }, []);

  // ---------------- result screens
  if (phase === 'result' && result) {
    const r = result;
    if (r.status === 'valid' || r.status === 'fully_used') return <ConfirmFlow p={p} result={r} method="qr" onDone={reset} online={online} />;
    return <RejectScreen result={r as Exclude<ScanResult, { status: 'valid' | 'fully_used' }>} onDone={reset} />;
  }

  const camActive = phase === 'scanning' || phase === 'starting';
  return (
    <div className="m-dark min-h-screen flex flex-col">
      <RHeader p={p} online={online} onMenu={() => setMenu(true)} />
      <RMenu p={p} open={menu} onClose={() => setMenu(false)} />
      {!online && <OfflineBanner />}
      <div className="px-5 pt-3 pb-5 flex flex-col gap-3.5 flex-1">
        {/* viewfinder */}
        <div className="relative rounded-[28px] overflow-hidden border border-white/10" style={{ height: camActive ? 440 : 340, background: 'radial-gradient(circle at 50% 45%, #232C48 0%, #0B0F1B 72%)' }}>
          <div id={READER_ID} className="absolute inset-0 [&_video]:!w-full [&_video]:!h-full [&_video]:object-cover" />
          {(['top-14 start-14 border-t-4 border-s-4 rounded-ss-[18px]', 'top-14 end-14 border-t-4 border-e-4 rounded-se-[18px]', 'bottom-14 start-14 border-b-4 border-s-4 rounded-es-[18px]', 'bottom-14 end-14 border-b-4 border-e-4 rounded-ee-[18px]'] as const).map((c) => (
            <div key={c} className={`absolute w-11 h-11 pointer-events-none ${c}`} style={{ borderColor: phase === 'scanning' ? 'var(--g)' : 'rgb(var(--c-g) / 0.40)' }} />
          ))}
          {phase === 'idle' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center px-8">
              <span className="w-[74px] h-[74px] rounded-full bg-gold/10 text-gold flex items-center justify-center"><Camera size={34} strokeWidth={1.5} /></span>
              <b className="text-[17px]">الكاميرا متوقفة</b><span className="text-[13px] text-[#9AA0B4] leading-6">اضغط «ابدأ المسح» وسيُطلب إذن الكاميرا مرة واحدة فقط</span>
            </div>
          )}
          {phase === 'validating' && (
            <div className="absolute inset-0 bg-[#0B0F1BDD] flex flex-col items-center justify-center gap-4 text-center px-6">
              <span className="spin w-20 h-20 rounded-full border-4 border-white/10 border-t-gold border-e-gold" />
              <b className="text-xl">جارٍ التحقق من الدعوة…</b><span className="text-[13.5px] text-[#9AA0B4] leading-6">لن يظهر أي نجاح قبل تأكيد السيرفر</span>
            </div>
          )}
          {phase === 'scanning' && (
            <div className="absolute bottom-4 inset-x-4 flex justify-between">
              <button onClick={toggleTorch} className={`w-[52px] h-[52px] rounded-full flex items-center justify-center ${torch ? 'bg-gold text-navy-900' : 'bg-white/15 text-ivory'}`} aria-label="الفلاش" aria-pressed={torch}><Zap size={23} /></button>
              <button onClick={() => { void stop(); setPhase('idle'); }} className="w-[52px] h-[52px] rounded-full bg-white/15 text-ivory flex items-center justify-center" aria-label="إيقاف"><X size={23} /></button>
              <button onClick={switchCam} disabled={cams.length < 2} className="w-[52px] h-[52px] rounded-full bg-white/15 text-ivory flex items-center justify-center disabled:opacity-40" aria-label="تبديل الكاميرا"><SwitchCamera size={23} /></button>
            </div>
          )}
        </div>

        {error && <div className="rounded-2xl bg-[#4A2424] border border-[#F0656555] px-3.5 py-3 text-[13.5px] text-[#FBE3E3]" role="alert">{error}</div>}

        {phase === 'denied' ? (
          <div className="rounded-[20px] bg-[#1A1220] border border-[#F0656533] p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2.5"><CameraOff size={22} color="#F59B9B" /><b className="text-[17px]">تم رفض إذن الكاميرا</b></div>
            <ol className="text-sm leading-7 text-[#D8D2C2] list-decimal ps-5">
              <li>آيفون: اضغط «aA» في شريط العنوان ← إعدادات موقع الويب ← الكاميرا ← سماح</li>
              <li>أندرويد: اضغط أيقونة القفل ← الأذونات ← الكاميرا ← سماح</li>
              <li>ارجع واضغط «إعادة المحاولة»</li>
            </ol>
            <button className="mbtn btn-gold" onClick={() => start()}><RefreshCw size={21} />إعادة المحاولة</button>
          </div>
        ) : phase === 'explain' ? (
          <div className="rounded-[24px] bg-ivory text-navy-900 p-5 flex flex-col gap-3">
            <b className="text-xl text-center">نحتاج إذن الكاميرا</b>
            <p className="text-sm leading-7 text-ink-600 text-center">لمسح رموز الدعوات فقط. لا نحفظ أي صور أو فيديو، والكاميرا تعمل فقط أثناء المسح.</p>
            <button className="mbtn bg-navy-900 text-ivory" onClick={() => start()}>متابعة</button>
            <button className="text-sm text-ink-600" onClick={() => setPhase('idle')}>ليس الآن</button>
          </div>
        ) : !camActive && phase !== 'validating' ? (
          <button className="mbtn btn-gold !h-[66px] text-[19px] disabled:opacity-40" disabled={!online || !p.can.scan} onClick={() => (cams.length ? start() : setPhase('explain'))}><ScanLine size={24} strokeWidth={2} />ابدأ المسح</button>
        ) : null}

        {p.can.manual && <Link href="/check-in/manual" className="mbtn mbtn-sm border border-white/15 text-ivory"><Search size={19} />بحث يدوي عن ضيف</Link>}

        {p.demo && phase === 'idle' && (
          <details className="rounded-2xl border border-dashed border-gold/40 px-3.5 py-2.5 text-[13px] text-[#D8D2C2]">
            <summary className="cursor-pointer text-gold">وضع التجربة: جرّب بدون كاميرا</summary>
            <div className="flex flex-wrap gap-2 mt-2.5">{p.demoSamples.map((d) => <button key={d.label} className="chip !h-8 !bg-white/10 !border-white/15 !text-ivory" onClick={() => validate(d.payload)}>{d.label}</button>)}</div>
            <div className="flex gap-2 mt-2.5"><input value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="ألصق محتوى الرمز WG1:…" className="inp !h-10 !bg-white/10 !border-white/15 !text-ivory text-xs" dir="ltr" /><button className="btn btn-sm btn-gold" onClick={() => paste && validate(paste)}>تحقق</button></div>
          </details>
        )}

        <RecentList p={p} />
      </div>
    </div>
  );
}
