'use client';
import { useEffect, useState } from 'react';

/** Days / hours / minutes / seconds until the wedding (wedding time zone). */
export function Countdown({ target, accent, light }: { target: number; accent: string; light: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  if (now === null) return <div className="h-[92px]" />;
  const left = Math.max(0, target - now);
  if (left === 0) return <div className="text-[18px] font-semibold" style={{ color: accent }}>اليوم يومنا 🤍</div>;
  const parts = [
    [Math.floor(left / 86400000), 'يوم'], [Math.floor(left / 3600000) % 24, 'ساعة'],
    [Math.floor(left / 60000) % 60, 'دقيقة'], [Math.floor(left / 1000) % 60, 'ثانية'],
  ] as const;
  return (
    <div className="flex gap-2.5 sm:gap-4 justify-center" role="timer" aria-label="الوقت المتبقي للعرس">
      {parts.map(([v, l]) => (
        <div key={l} className="w-[68px] sm:w-[84px] rounded-2xl py-3 flex flex-col items-center"
          style={{ background: light ? '#ffffffcc' : 'rgba(255,255,255,0.06)', border: `1px solid ${accent}55` }}>
          <b className="num text-[26px] sm:text-[32px] leading-none">{String(v).padStart(2, '0')}</b>
          <span className="text-[12px] mt-1.5 opacity-80">{l}</span>
        </div>
      ))}
    </div>
  );
}
