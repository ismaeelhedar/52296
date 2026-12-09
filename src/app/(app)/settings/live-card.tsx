'use client';
import { useEffect, useState } from 'react';
import type { CardData } from '@/lib/invite';
import { renderCard } from '@/components/invite-card';

/** The real invitation card, redrawn a moment after each change in the form (sample guest, fake QR). */
export function LiveCard({ data }: { data: CardData }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const key = JSON.stringify(data);
  useEffect(() => {
    let alive = true;
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        const b = await renderCard(data);
        if (!alive) return;
        setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); });
      } finally { if (alive) setBusy(false); }
    }, 350);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <div className="card flex flex-col items-center gap-2.5">
      <div className="card-h w-full !mb-0"><h3>شكل البطاقة</h3><span className={`text-[11.5px] ${busy ? 'text-gold-text' : 'text-ink-500'}`}>{busy ? 'يتحدّث…' : 'مباشر'}</span></div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="معاينة بطاقة الدعوة" className={`w-full max-w-[300px] rounded-xl shadow-[0_14px_34px_-18px_rgba(0,0,0,0.5)] transition-opacity ${busy ? 'opacity-70' : ''}`} /> : <div className="w-full max-w-[300px] aspect-[1080/1660] rounded-xl sk" />}
      <p className="hint text-[12px] text-center">ضيف تجريبي ورمز غير حقيقي. تتحدّث وأنت تكتب.</p>
    </div>
  );
}
