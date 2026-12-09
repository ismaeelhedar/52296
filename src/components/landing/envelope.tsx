'use client';
import { useEffect, useState } from 'react';
import { startMusic } from './player';

/** The opening envelope: sealed with the couple's monogram; one tap opens it (and starts the music). */
export function Envelope({ monogram, to, bg, paper, accent, text, auto }: { monogram: string; to?: string; bg: string; paper: string; accent: string; text: string; auto: boolean }) {
  const [state, setState] = useState<'closed' | 'opening' | 'gone' | 'skip'>('closed');
  useEffect(() => {
    try { if (sessionStorage.getItem('wd-env') === '1') setState('skip'); } catch { /* */ }
  }, []);
  useEffect(() => {
    document.documentElement.style.overflow = state === 'closed' || state === 'opening' ? 'hidden' : '';
    return () => { document.documentElement.style.overflow = ''; };
  }, [state]);
  if (state === 'gone' || state === 'skip') return null;
  const open = () => {
    if (state !== 'closed') return;
    startMusic(auto); // inside the tap: allowed to play sound
    setState('opening');
    try { sessionStorage.setItem('wd-env', '1'); } catch { /* */ }
    setTimeout(() => setState('gone'), 1900);
  };
  return (
    <div className={`env-wrap ${state === 'opening' ? 'env-out' : ''}`} style={{ background: bg }} onClick={open} role="button" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') open(); }} aria-label="افتح الدعوة">
      <div className={`env ${state === 'opening' ? 'env-open' : ''}`} style={{ ['--paper' as string]: paper, ['--accent' as string]: accent }}>
        <div className="env-letter"><span style={{ color: accent }}>دعوة حفل زفاف</span>{to && <b>{to}</b>}</div>
        <div className="env-back" />
        <div className="env-front" />
        <div className="env-flap" />
        <div className="env-seal" style={{ background: accent }}><span>{monogram}</span></div>
      </div>
      <div className="env-hint" style={{ color: text }}>{to ? <>إلى <b>{to}</b> · </> : null}اضغط لفتح الدعوة</div>
    </div>
  );
}
