'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

/** Phone: swipe through photos; desktop: grid. Tap a photo to see it large (swipe / arrows / Esc). */
export function Gallery({ srcs }: { srcs: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const touch = useRef<number | null>(null);
  const go = (d: number) => setOpen((i) => (i === null ? i : (i + d + srcs.length) % srcs.length));
  useEffect(() => {
    if (open === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); };
    window.addEventListener('keydown', k);
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <>
      <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto sm:overflow-visible snap-x snap-mandatory -mx-5 px-5 sm:mx-0 sm:px-0 pb-2 no-scrollbar">
        {srcs.map((s, i) => (
          <button key={s} type="button" onClick={() => setOpen(i)} className={`snap-center flex-none w-[78%] sm:w-auto ${i === 0 && srcs.length > 2 ? 'sm:col-span-2 sm:row-span-2' : ''}`} aria-label={`عرض الصورة ${i + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s} alt="" loading="lazy" className="w-full h-full object-cover rounded-2xl aspect-[4/5] sm:aspect-square" />
          </button>
        ))}
      </div>
      {srcs.length > 1 && <div className="sm:hidden text-center text-[12px] text-ink-500 mt-1">اسحب لتشوف باقي الصور</div>}
      {open !== null && (
        <div className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center" role="dialog" aria-modal="true" aria-label="الصور"
          onClick={() => setOpen(null)}
          onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => { if (touch.current === null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); touch.current = null; }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={srcs[open]} alt="" className="max-w-[94vw] max-h-[84vh] object-contain rounded-xl" onClick={(e) => e.stopPropagation()} />
          <button className="absolute top-4 end-4 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center" onClick={() => setOpen(null)} aria-label="إغلاق"><X size={22} /></button>
          {srcs.length > 1 && <>
            <button className="absolute start-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="السابقة"><ChevronRight size={24} className="ltr:rotate-180" /></button>
            <button className="absolute end-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="التالية"><ChevronLeft size={24} className="ltr:rotate-180" /></button>
          </>}
          <div className="absolute bottom-5 inset-x-0 text-center text-white/80 text-[13px] num">{open + 1} / {srcs.length}</div>
        </div>
      )}
    </>
  );
}
