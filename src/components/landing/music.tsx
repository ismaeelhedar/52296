'use client';
import { useEffect, useRef, useState } from 'react';
import { Music2, VolumeX } from 'lucide-react';
import { onPlaying, registerAudio, startMusic, toggleMusic } from './player';

/** Floating music button. Music is on by default: it starts with the envelope tap (or the first tap anywhere). */
export function MusicButton({ src, auto, accent, waitForEnvelope }: { src: string; auto: boolean; accent: string; waitForEnvelope: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    registerAudio(ref.current);
    const off = onPlaying(setPlaying);
    // without an envelope, browsers still need one tap before sound: start on the first one
    const first = () => { if (auto) startMusic(true); };
    if (!waitForEnvelope) window.addEventListener('pointerdown', first, { once: true });
    return () => { off(); registerAudio(null); window.removeEventListener('pointerdown', first); };
  }, [auto, waitForEnvelope]);
  return (
    <>
      <audio ref={ref} src={src} loop preload="auto" />
      <button type="button" onClick={(e) => { e.stopPropagation(); toggleMusic(); }}
        className="fixed bottom-5 end-5 z-40 w-11 h-11 rounded-full flex items-center justify-center text-white shadow-[0_10px_26px_-8px_rgba(0,0,0,0.5)] backdrop-blur"
        style={{ background: `${accent}dd` }} aria-label={playing ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'} aria-pressed={playing}>
        {playing ? <span className="eq" aria-hidden><i /><i /><i /><i /></span> : <span className="relative"><Music2 size={20} /><VolumeX size={12} className="absolute -bottom-1 -end-2" /></span>}
      </button>
    </>
  );
}
