'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';
import clsx from 'clsx';

// ------------------------------------------------------------------ toasts
type Toast = { id: number; tone: 'ok' | 'warn' | 'err'; title: string; desc?: string };
const ToastCtx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function Toaster({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { ...t, id }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-6 inset-x-0 px-4 flex flex-col items-center gap-2 z-[100] pointer-events-none" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-[13.5px] shadow-2xl min-w-[280px] max-w-[92vw]"
            style={{ background: t.tone === 'err' ? '#3A1F1F' : 'var(--n900)', color: '#FBF8F1' }}>
            {t.tone === 'ok' ? <CheckCircle2 size={22} color="#46D493" /> : t.tone === 'warn' ? <AlertTriangle size={22} color="#E6B450" /> : <XCircle size={22} color="#F06565" />}
            <div><b>{t.title}</b>{t.desc && <div className="text-xs opacity-80">{t.desc}</div>}</div>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ------------------------------------------------------------------ modal
export function Modal({ open, onClose, title, sub, icon, iconTone = 'gold', width = 560, children, footer }: {
  open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; icon?: ReactNode; iconTone?: 'gold' | 'ok' | 'warn' | 'err'; width?: number; children: ReactNode; footer?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [open, onClose]);
  if (!open) return null;
  const tones = { gold: ['var(--gl)', 'var(--gt)'], ok: ['var(--okb)', 'var(--ok)'], warn: ['var(--wab)', 'var(--wa)'], err: ['var(--erb)', 'var(--er)'] }[iconTone];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgb(var(--c-n950) / 0.60)', backdropFilter: 'blur(2px)' }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" className="bg-white rounded-[22px] shadow-2xl overflow-hidden w-full outline-none max-h-[92vh] flex flex-col" style={{ maxWidth: width }}>
        <div className="flex items-start gap-3.5 px-6 pt-5">
          {icon && <span className="w-11 h-11 rounded-[14px] flex items-center justify-center flex-none" style={{ background: tones[0], color: tones[1] }}>{icon}</span>}
          <div className="flex-1"><div className="text-lg font-bold">{title}</div>{sub && <div className="hint text-[13px] mt-0.5">{sub}</div>}</div>
          <button className="text-ink-500 p-1" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
        </div>
        <div className="px-6 py-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 bg-ivory border-t border-line flex flex-wrap gap-2.5 justify-end">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ------------------------------------------------------------------ toggle
export function Toggle({ name, defaultChecked, label, desc }: { name: string; defaultChecked: boolean; label: string; desc?: string }) {
  const [on, setOn] = useState(defaultChecked);
  return (
    <div className="flex items-center gap-4 py-3.5 border-b border-[#F2EDE2] last:border-0">
      <div className="flex-1"><div className="font-semibold text-sm">{label}</div>{desc && <div className="hint text-[12.5px] mt-0.5">{desc}</div>}</div>
      <input type="hidden" name={`${name}__present`} value="1" />
      {on && <input type="hidden" name={name} value="on" />}
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="tog" onClick={() => setOn(!on)} />
    </div>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <span className={clsx('spin inline-block rounded-full border-[3px] border-white/30 border-t-gold', className)} style={{ width: size, height: size }} aria-hidden />;
}

/** Warn before leaving a page with unsaved changes. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}
