'use client';
import { useEffect, useState } from 'react';
import { Smartphone, X } from 'lucide-react';

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** «ثبّت على الموبايل»: Android/desktop Chrome get the real install prompt; iPhone gets the two-tap instructions. */
export function InstallApp({ variant = 'dark' }: { variant?: 'dark' | 'light' | 'row' }) {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone) setInstalled(true);
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent));
    const on = (e: Event) => { e.preventDefault(); setEvt(e as PromptEvent); };
    window.addEventListener('beforeinstallprompt', on);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  if (installed) return null;
  const cls = variant === 'dark'
    ? 'flex items-center gap-3 px-3 py-2 text-[14px] text-[#C9CCD6]'
    : variant === 'row' ? 'flex items-center gap-3 px-3 py-3 text-[14.5px]' : 'btn btn-sm btn-sec';
  return (
    <>
      <button type="button" className={cls} onClick={async () => {
        if (evt) { await evt.prompt(); const r = await evt.userChoice; if (r.outcome === 'accepted') setInstalled(true); setEvt(null); }
        else setHelp(true);
      }}><Smartphone size={variant === 'light' ? 16 : 19} className={variant === 'dark' ? 'text-gold' : variant === 'row' ? 'text-gold-text' : ''} />تثبيت على الموبايل</button>
      {help && (
        <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center p-4" onClick={() => setHelp(false)}>
          <div className="bg-white text-ink-900 rounded-3xl p-5 w-full max-w-[420px] flex flex-col gap-3 text-[14.5px] leading-7" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center"><b className="flex-1 text-[16px]">إضافة للشاشة الرئيسية</b><button onClick={() => setHelp(false)} aria-label="إغلاق"><X size={20} /></button></div>
            {ios ? (
              <ol className="list-decimal ps-5">
                <li>افتح الموقع من <b>Safari</b>.</li>
                <li>اضغط زر <b>المشاركة</b> (المربع مع السهم) أسفل الشاشة.</li>
                <li>اختر <b>«إضافة إلى الشاشة الرئيسية»</b> ثم <b>إضافة</b>.</li>
              </ol>
            ) : (
              <ol className="list-decimal ps-5">
                <li>افتح الموقع من <b>Chrome</b>.</li>
                <li>اضغط <b>⋮</b> أعلى الشاشة.</li>
                <li>اختر <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li>
              </ol>
            )}
            <p className="text-ink-500 text-[13px]">بعدها تظهر أيقونة العرس على الشاشة، ويفتح الماسح بكامل الشاشة مثل أي تطبيق.</p>
          </div>
        </div>
      )}
    </>
  );
}
