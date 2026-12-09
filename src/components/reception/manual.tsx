'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Hand, Search, X } from 'lucide-react';
import type { DisplayQrStatus, ScanResult } from '@/lib/types';
import { manualSearchAction } from '@/lib/actions';
import { ConfirmFlow, OfflineBanner, useOnline, type ReceptionProps } from './flow';
import { Spinner } from '@/components/client';

type Hit = { id: string; name: string; code: string; maskedPhone: string; allowed: number; checkedIn: number; remaining: number; qr: DisplayQrStatus };

export function ManualSearch(p: ReceptionProps & { initialQuery?: string }) {
  const [q, setQ] = useState(p.initialQuery ?? '');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState<Hit | null>(null);
  const [confirm, setConfirm] = useState<Extract<ScanResult, { status: 'valid' | 'fully_used' }> | null>(null);
  const online = useOnline();

  const search = useCallback(async (term: string) => {
    if (term.trim().length < 2) { setHits(null); return; }
    setLoading(true);
    const r = await manualSearchAction(term);
    setLoading(false);
    setHits(r.ok ? r.data! : []);
  }, []);
  useEffect(() => { const t = setTimeout(() => search(q), 300); return () => clearTimeout(t); }, [q, search]);

  if (confirm) return <ConfirmFlow p={p} result={confirm} method="manual" online={online} onDone={() => { setConfirm(null); setSel(null); void search(q); }} />;

  const choose = (h: Hit) => {
    setConfirm({ status: h.remaining > 0 ? 'valid' : 'fully_used', qrId: '', guest: { id: h.id, name: h.name, code: h.code, category: 'بحث يدوي' }, allowed: h.allowed, checkedIn: h.checkedIn, remaining: h.remaining });
  };

  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      <div className="flex items-center justify-between px-5 pt-5 pb-3">
        <Link href="/check-in" className="w-11 h-11 rounded-[14px] border border-line flex items-center justify-center" aria-label="رجوع"><ChevronRight size={20} className="ltr:rotate-180" /></Link>
        <b className="text-[19px]">بحث يدوي</b><span className="badge b-wa">يُسجَّل «يدوي»</span>
      </div>
      {!online && <div className="mb-3"><OfflineBanner /></div>}
      <div className="px-5 pb-5 flex flex-col gap-3 flex-1">
        <div className="relative"><Search size={20} className="absolute top-[18px] start-4" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="inp !h-14 !rounded-2xl ps-12 pe-11 text-[17px]" placeholder="اسم الضيف، الهاتف، أو رمز الدعوة" aria-label="بحث" />
          {q && <button className="absolute top-4 end-3.5 text-ink-500" onClick={() => setQ('')} aria-label="مسح"><X size={18} /></button>}</div>
        <div className="flex items-center gap-2 text-[12.5px] text-ink-500">{loading ? <Spinner size={14} className="!border-ink-500/30 !border-t-gold-text" /> : hits ? `${hits.length} نتائج` : 'اكتب حرفين على الأقل'}</div>
        {hits && hits.length === 0 && !loading && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-3">
            <div className="w-24 h-24 rounded-full bg-gold-tint text-gold-text flex items-center justify-center" style={{ boxShadow: '0 0 0 10px #fff, 0 0 0 11px var(--line)' }}><Search size={42} strokeWidth={1.5} /></div>
            <b className="text-xl mt-2">لا يوجد ضيف بهذا البحث</b><span className="text-[14.5px] text-ink-600 leading-7">جرّب جزءاً من الاسم، أو رقم الهاتف، أو رمز الدعوة المطبوع على البطاقة.</span>
          </div>
        )}
        {hits?.map((h) => (
          <div key={h.id} className={`card !rounded-[20px] !p-3.5 flex flex-col gap-2.5 ${sel?.id === h.id ? '!border-2 !border-gold' : ''}`} onClick={() => setSel(h)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(h)}>
            <div className="flex items-center gap-3">
              <span className="w-[42px] h-[42px] rounded-full bg-[#EFE4CC] text-[#5E4720] font-semibold flex items-center justify-center">{h.name.replace(/^عائلة\s*/, '').charAt(0)}</span>
              <div className="flex-1 min-w-0"><b className="text-base">{h.name}</b><div className="font-mono text-xs text-ink-500">{h.code} · <span dir="ltr">{h.maskedPhone}</span></div></div>
              <span className={`badge ${h.remaining === 0 ? 'b-ok' : h.checkedIn > 0 ? 'b-wa' : 'b-in'}`}><i />{h.checkedIn === 0 ? 'لم يحضر' : `حضر ${h.checkedIn}/${h.allowed}`}</span>
            </div>
            {sel?.id === h.id && (
              <>
                <div className="flex gap-1.5">{[[h.allowed, 'مسموح'], [h.checkedIn, 'دخلوا'], [h.remaining, 'متبقٍّ']].map(([v, l]) => <div key={String(l)} className="mstat bg-ivory-2 !py-2"><b className="!text-xl">{v}</b><span className="text-ink-600 text-xs">{l}</span></div>)}</div>
                {h.qr === 'revoked' ? <div className="rounded-xl bg-err-bg text-err-text p-3 text-sm">رمز هذه الدعوة ملغى. لا يمكن تسجيلها من حساب الموظف.</div>
                  : <button className="mbtn mbtn-sm !h-12 bg-navy-900 text-ivory" disabled={!online} onClick={(e) => { e.stopPropagation(); choose(h); }}>اختيار وتأكيد العدد</button>}
              </>
            )}
          </div>
        ))}
        <div className="mt-auto pt-2 flex flex-col gap-2">
          <div className="text-[12.5px] text-ink-500 text-center leading-6">تظهر البيانات الضرورية فقط · الهاتف مخفي جزئياً</div>
          <span className="mbtn mbtn-sm border border-line-2"><Hand size={19} />استدعاء مدير الاستقبال</span>
        </div>
      </div>
    </div>
  );
}
