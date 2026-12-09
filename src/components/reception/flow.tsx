'use client';

import Link from 'next/link';
import { InstallApp } from '@/components/install-app';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle, Check, CheckCircle2, ChevronLeft, Clock, Globe, Hand, History, Info, KeyRound, LayoutGrid, Lock, LogOut, Menu, Minus, Plus, RefreshCw, ScanLine,
  Search, ShieldCheck, UserRound, WifiOff, X,
} from 'lucide-react';
import type { ScanResult } from '@/lib/types';
import { checkinAction, logoutAction, setLocaleAction } from '@/lib/actions';
import { Crest, Sprig } from '@/components/ui';
import { Spinner } from '@/components/client';

export interface ReceptionProps {
  user: { name: string; role: string; entrance: string };
  wedding: { name: string; monogram: string; venue: string };
  can: { scan: boolean; manual: boolean; override: boolean; dashboard: boolean };
  settings: { autoReturn: boolean; autoReturnSeconds: number; haptics: boolean; partial: boolean };
  recent: { id: string; name: string; count: number; at: string; method: string }[];
  todayCount: number;
  demo: boolean;
  demoSamples: { label: string; payload: string }[];
}

export const fmtT = (iso: string) => new Intl.DateTimeFormat('ar-SY-u-nu-latn', { timeZone: 'Asia/Damascus', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));

export function vibrate(on: boolean, kind: 'ok' | 'warn' | 'err') {
  if (!on || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  navigator.vibrate(kind === 'ok' ? 60 : kind === 'warn' ? [80, 60, 80] : [200, 80, 200]);
}

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return online;
}

export function useClock() {
  const [now, setNow] = useState<string>('');
  useEffect(() => { const f = () => setNow(fmtT(new Date().toISOString())); f(); const i = setInterval(f, 30000); return () => clearInterval(i); }, []);
  return now;
}

// ------------------------------------------------------------------ header + menu
export function RHeader({ p, online, onMenu }: { p: ReceptionProps; online: boolean; onMenu: () => void }) {
  const now = useClock();
  return (
    <div className="flex items-center justify-between px-5 pt-5 pb-2.5">
      <div className="flex items-center gap-2.5 min-w-0"><Crest size={40} text={p.wedding.monogram} />
        <div className="min-w-0"><b className="disp text-lg text-ivory block leading-tight truncate">{p.wedding.name}</b><span className="text-xs text-[#9AA0B4]">{now} · {p.user.name.split(' ')[0]}</span></div></div>
      <div className="flex gap-2 items-center">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ${online ? 'bg-[#17402C] text-[#9FE0BD]' : 'bg-[#4A2424] text-[#F5B5B5]'}`}><i className={`w-[7px] h-[7px] rounded-full ${online ? 'bg-[#3DD68C]' : 'bg-[#F06565]'}`} />{online ? 'متصل' : 'غير متصل'}</span>
        <button onClick={onMenu} className="w-11 h-11 rounded-[14px] border border-white/10 text-ivory flex items-center justify-center" aria-label="القائمة"><Menu size={20} /></button>
      </div>
    </div>
  );
}

export function RMenu({ p, open, onClose }: { p: ReceptionProps; open: boolean; onClose: () => void }) {
  const [, start] = useTransition();
  if (!open) return null;
  const items: [ReactNode, string, string, boolean][] = [
    [<ScanLine key="s" size={20} />, 'ماسح الدخول', '/check-in', p.can.scan],
    [<Search key="m" size={20} />, 'بحث يدوي', '/check-in/manual', p.can.manual],
    [<LayoutGrid key="d" size={20} />, 'لوحة التحكم', '/dashboard', p.can.dashboard],
    [<UserRound key="p" size={20} />, 'ملفي الشخصي', '/profile', true],
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-[480px] h-full">
        <aside className="m-dark absolute inset-y-0 start-0 w-[310px] bg-navy-900 p-5 flex flex-col gap-4 shadow-2xl">
          <button className="absolute top-4 end-4 text-ivory" onClick={onClose} aria-label="إغلاق"><X size={20} /></button>
          <div className="flex items-center gap-3"><span className="w-[52px] h-[52px] rounded-full bg-gold text-navy-900 text-xl font-semibold flex items-center justify-center">{p.user.name.charAt(0)}</span>
            <div><b className="text-[17px]">{p.user.name}</b><div className="text-[12.5px] text-[#9AA0B4]">{p.user.role} · {p.user.entrance}</div></div></div>
          <div className="rounded-2xl border border-gold/20 bg-white/5 px-3.5 py-3 flex gap-2.5 items-center"><span className="w-2 h-2 rounded-full bg-[#46D493]" /><div className="text-[13px]"><b>الحفل جارٍ الآن</b><div className="text-xs text-[#9AA0B4]">{p.wedding.venue}</div></div></div>
          <nav className="flex flex-col gap-1">{items.filter((i) => i[3]).map(([ic, l, h]) => <Link key={h} href={h} onClick={onClose} className="flex items-center gap-3 px-3 py-3 rounded-[14px] text-[15px] text-[#C9CCD6] hover:bg-white/5"><span className="text-gold">{ic}</span>{l}</Link>)}</nav>
          <InstallApp />
          <button className="flex items-center gap-3 px-3 py-2 text-[14px] text-[#C9CCD6]" onClick={() => start(() => setLocaleAction('en'))}><Globe size={19} className="text-[#9AA0B4]" />English</button>
          <div className="mt-auto flex flex-col gap-2.5">
            <div className="text-xs text-[#7F869C] leading-6">صلاحياتك: {[p.can.scan && 'المسح والتأكيد', p.can.manual && 'البحث والتسجيل اليدوي', p.can.override && 'التجاوز'].filter(Boolean).join('، ')}</div>
            <form action={logoutAction}><button className="mbtn mbtn-sm border border-[#F0656555] text-[#F5B5B5]"><LogOut size={19} />تسجيل الخروج</button></form>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  return (
    <div className="mx-5 rounded-2xl bg-[#4A2424] border border-[#F0656555] px-3.5 py-3 flex gap-2.5 items-center text-[13.5px] text-[#FBE3E3]" role="alert">
      <WifiOff size={20} color="#F59B9B" /><div><b>لا يوجد اتصال بالإنترنت</b><div className="text-[12.5px] text-[#E4C9C9]">المسح متوقف حتى يعود الاتصال. استخدم قائمة الباب المطبوعة وضع علامة لكل من يدخل، ثم سجّلهم بالبحث اليدوي عند عودة الإنترنت.</div></div>
    </div>
  );
}

// ------------------------------------------------------------------ result screens
function ResultHead({ bg, fg, icon, title, chip, name, sub, iconBg = '#FFFFFF2E', iconFg = '#fff' }: { bg: string; fg: string; icon: ReactNode; title: string; chip?: string; name: string; sub: string; iconBg?: string; iconFg?: string }) {
  return (
    <div className="relative overflow-hidden px-5 pt-5 pb-6" style={{ background: bg, color: fg }}>
      <Sprig width={220} color={fg} opacity={0.14} className="absolute -top-6 -start-16" />
      <div className="relative flex items-center gap-2.5"><span className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: iconBg, color: iconFg }}>{icon}</span><b className="text-[19px]">{title}</b>
        {chip && <span className="ms-auto text-xs rounded-full px-3 py-1" style={{ background: '#FFFFFF2E' }}>{chip}</span>}</div>
      <div className="relative disp text-[38px] leading-tight mt-3.5">{name}</div>
      <div className="relative text-sm opacity-90">{sub}</div>
    </div>
  );
}

function Stats3({ allowed, before, remaining }: { allowed: number; before: number; remaining: number }) {
  return (
    <div className="flex gap-2">
      <div className="mstat bg-white border border-line"><b>{allowed}</b><span className="text-ink-600">مسموح</span></div>
      <div className="mstat bg-white border border-line"><b>{before}</b><span className="text-ink-600">دخلوا سابقاً</span></div>
      <div className="mstat bg-ok-bg border border-[#BFE0CB]"><b className="text-ok-text">{remaining}</b><span className="text-ok-text">متبقٍّ</span></div>
    </div>
  );
}

const MLABEL: Record<string, string> = { qr: 'QR', manual: 'يدوي', override: 'تجاوز' };

type Valid = Extract<ScanResult, { status: 'valid' | 'fully_used' }>;

/**
 * Confirm → success / retry flow shared by the scanner and manual search.
 * The idempotency key is created once per confirm screen and reused for retries.
 */
export function ConfirmFlow({ p, result, method, onDone, online }: { p: ReceptionProps; result: Valid; method: 'qr' | 'manual'; onDone: () => void; online: boolean }) {
  const [count, setCount] = useState(Math.max(1, result.remaining));
  const [phase, setPhase] = useState<'confirm' | 'confirming' | 'success' | 'retry' | 'override'>(result.status === 'fully_used' ? 'confirm' : 'confirm');
  const [ok, setOk] = useState<{ code: string; count: number; remaining: number; at: string; method: string } | null>(null);
  const [err, setErr] = useState('');
  const [reason, setReason] = useState('');
  const key = useRef<string>(crypto.randomUUID());
  const router = useRouter();
  const max = result.remaining;

  const send = async (m: 'qr' | 'manual' | 'override', c: number, r?: string) => {
    setPhase('confirming'); setErr('');
    try {
      const res = await checkinAction({ guestId: result.guest.id, qrId: m === 'qr' ? result.qrId : null, count: c, method: m, idempotencyKey: key.current, reason: r });
      if (res.ok) { setOk(res.data!); setPhase('success'); vibrate(p.settings.haptics, 'ok'); router.refresh(); }
      else { setErr(res.error); setPhase(m === 'override' ? 'override' : 'confirm'); vibrate(p.settings.haptics, 'err'); }
    } catch {
      // network failure: we don't know if it reached the server → safe retry with the SAME key
      setPhase('retry'); vibrate(p.settings.haptics, 'warn');
    }
  };

  // ---------------- success
  const [left, setLeft] = useState(p.settings.autoReturnSeconds);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (phase !== 'success' || !p.settings.autoReturn || paused) return;
    if (left <= 0) { onDone(); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, paused, p.settings.autoReturn, onDone]);

  if (phase === 'success' && ok) {
    return (
      <div className="min-h-screen flex flex-col px-5 pt-7 pb-5 gap-4 text-white relative overflow-hidden dmk" style={{ backgroundColor: '#1F7A4D' }}>
        <Sprig width={260} color="#fff" opacity={0.25} className="absolute top-5 -end-8" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center relative">
          <div className="w-32 h-32 rounded-full bg-white flex items-center justify-center" style={{ boxShadow: '0 0 0 14px #FFFFFF1F, 0 0 0 30px #FFFFFF0D' }}><Check size={66} strokeWidth={2.6} color="#1F7A4D" /></div>
          <b className="text-2xl mt-3.5">{ok.method === 'override' ? 'تم التجاوز والتسجيل' : 'تم تسجيل الدخول'}</b>
          <div className="disp text-[40px] leading-tight">{result.guest.name}</div>
          <div className="grid grid-cols-2 gap-2.5 w-full mt-2">
            <div className="rounded-[18px] p-3.5 bg-white/15"><b className="num text-4xl block" dir="ltr">+{ok.count}</b><span className="text-sm text-[#DDF3E6]">سُجِّلوا الآن</span></div>
            <div className="rounded-[18px] p-3.5 bg-white/15"><b className="num text-4xl block">{ok.remaining}</b><span className="text-sm text-[#DDF3E6]">متبقٍّ للدعوة</span></div>
          </div>
          <span className="text-[13.5px] text-[#DDF3E6] num">{fmtT(ok.at)} · {MLABEL[ok.method]} · {p.user.name.split(' ')[0]} · {ok.code}</span>
        </div>
        {p.settings.autoReturn && (
          <>
            <div className="text-center text-[13.5px] text-[#DDF3E6] relative">{paused ? 'العودة التلقائية متوقفة' : <>العودة للماسح خلال {left} ثوانٍ · <button className="underline" onClick={() => setPaused(true)}>إيقاف</button></>}</div>
            <div className="prog relative" style={{ background: '#FFFFFF33', height: 6 }}><div style={{ width: `${(left / p.settings.autoReturnSeconds) * 100}%`, background: '#fff', transition: 'width 1s linear' }} /></div>
          </>
        )}
        <button className="mbtn bg-white text-ok-text relative" onClick={onDone}><ScanLine size={22} />{method === 'qr' ? 'امسح التالي' : 'ضيف آخر'}</button>
      </div>
    );
  }

  if (phase === 'retry') {
    return (
      <div className="min-h-screen bg-ivory flex flex-col">
        <ResultHead bg="#7A5200" fg="#fff" icon={<AlertTriangle size={24} />} title="لم يتم التأكيد" name={result.guest.name} sub={`${result.guest.code} · طلب دخول ${count}`} />
        <div className="p-5 flex flex-col gap-3.5 flex-1">
          <p className="text-[15.5px] leading-8">انقطعت الشبكة أثناء الإرسال، ولا نعرف بعد إذا وصل الطلب للسيرفر. <b>لا تُدخل الضيوف كمسجّلين بعد.</b></p>
          <div className="card !rounded-[20px] flex flex-col gap-2.5"><div className="flex gap-2.5 items-center"><ShieldCheck size={20} color="#1F7A4D" /><b>إعادة المحاولة آمنة</b></div>
            <span className="text-[13.5px] text-ink-600 leading-7">نرسل نفس الطلب بنفس المفتاح. إذا كان قد سُجِّل سابقاً لن يتكرر، وسنعرض النتيجة الصحيحة.</span></div>
          <div className="flex gap-2 items-center text-[13px] text-ink-600"><span className={`w-2.5 h-2.5 rounded-full ${online ? 'bg-[#E6B450]' : 'bg-err'}`} />{online ? 'الاتصال عاد · جاهز لإعادة الإرسال' : 'بانتظار عودة الاتصال…'}</div>
          <div className="mt-auto flex flex-col gap-2.5">
            <button className="mbtn bg-navy-900 text-ivory disabled:opacity-50" disabled={!online} onClick={() => send(method, count)}><RefreshCw size={22} color="var(--g)" />إعادة المحاولة</button>
            <button className="mbtn mbtn-sm border border-line-2" onClick={onDone}>إلغاء والعودة</button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'override') {
    return (
      <div className="min-h-screen bg-ivory flex flex-col">
        <ResultHead bg="#F2C14E" fg="#2B1D00" icon={<AlertTriangle size={24} />} iconBg="#2B1D00" iconFg="#F2C14E" title="تجاوز من المدير" name={result.guest.name} sub={`${result.guest.code} · ${result.checkedIn} من ${result.allowed}`} />
        <div className="p-5 flex flex-col gap-3 flex-1">
          <div className="flex gap-2.5 items-center bg-navy-900 text-[#F2E3BF] rounded-[14px] px-3.5 py-3 text-[13.5px]"><KeyRound size={18} />وضع التجاوز · {p.user.name} · {p.user.role}</div>
          <div className="card !rounded-[20px] flex flex-col gap-3">
            <div className="flex items-center justify-between"><b>عدد الأشخاص</b>
              <div className="flex items-center gap-3.5" dir="ltr"><button className="ibtn !rounded-full" onClick={() => setCount(Math.max(1, count - 1))} aria-label="إنقاص"><Minus size={18} /></button><b className="num text-[28px]">{count}</b><button className="ibtn !rounded-full !bg-navy-900 !text-[#F2E3BF]" onClick={() => setCount(Math.min(10, count + 1))} aria-label="زيادة"><Plus size={18} /></button></div></div>
            <div className="fld"><label htmlFor="or">سبب التجاوز (إلزامي)</label><textarea id="or" className="inp" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلاً: ابن عم العريس بموافقة العريس" />
              <div className="hint">10 أحرف على الأقل · يظهر في سجل التدقيق والتقارير</div></div>
          </div>
          {err && <div className="ferr text-sm" role="alert">{err}</div>}
          <div className="text-[12.5px] text-ink-500 flex gap-1.5 items-center"><ShieldCheck size={15} />التجاوز لا يستهلك سعة الدعوة ويُعرض منفصلاً في التقارير</div>
          <div className="mt-auto flex flex-col gap-2.5">
            <button className="mbtn bg-[#7A5200] text-white disabled:opacity-50" disabled={reason.trim().length < 10 || !online} onClick={() => send('override', count, reason)}><KeyRound size={21} />تأكيد التجاوز</button>
            <button className="mbtn mbtn-sm border border-line-2" onClick={onDone}>إلغاء</button>
          </div>
        </div>
      </div>
    );
  }

  // fully used
  if (result.status === 'fully_used') {
    return (
      <div className="min-h-screen bg-ivory flex flex-col">
        <ResultHead bg="#F2C14E" fg="#2B1D00" icon={<AlertTriangle size={24} />} iconBg="#2B1D00" iconFg="#F2C14E" title="الدعوة مستخدمة بالكامل" name={result.guest.name} sub={`${result.guest.code} · ${result.guest.category}`} />
        <div className="p-5 flex flex-col gap-3.5 flex-1">
          <p className="text-[15.5px] leading-8">كل المسموح لهم بهذه الدعوة دخلوا مسبقاً. لا يمكن تسجيل دخول إضافي.</p>
          <div className="card !rounded-[20px] !py-1.5">
            <div className="kv !py-3 text-[15px]"><span>المسجَّلون</span><b>{result.checkedIn} من {result.allowed}</b></div>
            {result.last && <><div className="kv !py-3 text-[15px]"><span>آخر دخول</span><b>{fmtT(result.last.at)}</b></div><div className="kv !py-3 text-[15px]"><span>بواسطة</span><b>{result.last.employee}</b></div><div className="kv !py-3 text-[15px]"><span>الطريقة</span><b>{MLABEL[result.last.method] ?? result.last.method}</b></div></>}
          </div>
          {!p.can.override && <div className="flex gap-2.5 bg-ivory-2 rounded-[14px] p-3.5 text-[13.5px] leading-7 text-ink-600"><Info size={18} color="var(--gt)" className="flex-none mt-1" />هل هناك خطأ؟ استدعِ مدير الاستقبال، التجاوز يحتاج صلاحية خاصة وسبباً مكتوباً.</div>}
          <div className="mt-auto flex flex-col gap-2.5">
            <button className="mbtn bg-navy-900 text-ivory" onClick={onDone}><ScanLine size={22} color="var(--g)" />{method === 'qr' ? 'امسح التالي' : 'رجوع'}</button>
            {p.can.override ? <button className="mbtn mbtn-sm border border-[#7A5200] text-[#7A5200]" onClick={() => { setCount(1); setPhase('override'); }}><KeyRound size={19} />تجاوز (مدير)</button>
              : <span className="mbtn mbtn-sm border border-line-2"><Hand size={19} />استدعِ مدير الاستقبال</span>}
          </div>
        </div>
      </div>
    );
  }

  // valid → confirm
  const busy = phase === 'confirming';
  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      <ResultHead bg="#1F7A4D" fg="#fff" icon={<Check size={24} strokeWidth={2.4} />} title="دعوة صالحة" chip={result.checkedIn > 0 ? 'مستخدمة جزئياً' : 'أول وصول'} name={result.guest.name} sub={`${result.guest.code} · ${result.guest.category}`} />
      <div className="p-5 flex flex-col gap-3.5 flex-1">
        <Stats3 allowed={result.allowed} before={result.checkedIn} remaining={result.remaining} />
        {result.last ? (
          <div className="rounded-[14px] bg-[#FFFBF2] border border-[#F0E2C2] px-3.5 py-2.5 text-[13px] flex gap-2 items-center text-warn-text"><History size={16} />الدخول السابق: {fmtT(result.last.at)} · {result.last.employee} · دخل {result.last.count}</div>
        ) : <div className="text-[13px] text-ink-600 flex gap-1.5 items-center"><Info size={15} color="var(--gt)" />لم يدخل أحد من هذه الدعوة بعد</div>}
        {busy && <div className="rounded-[14px] bg-ivory-2 px-3.5 py-2.5 text-[13px] flex gap-2 items-center text-ink-600"><Lock size={16} />الأزرار مقفلة حتى يرد السيرفر · يمنع التسجيل المزدوج</div>}
        <div className={`card !rounded-[24px] flex flex-col items-center gap-3 ${busy ? 'opacity-60' : ''}`}>
          <b className="text-[17px]">كم شخصاً وصل الآن؟</b>
          <div className="flex items-center gap-6" dir="ltr">
            <button className="w-16 h-16 rounded-full border border-line-2 text-3xl disabled:opacity-40" onClick={() => setCount(Math.max(1, count - 1))} disabled={busy || count <= 1 || !p.settings.partial} aria-label="إنقاص"><Minus size={28} className="mx-auto" /></button>
            <b className="num text-[60px] min-w-[60px] text-center">{count}</b>
            <button className="w-16 h-16 rounded-full bg-navy-900 text-[#F2E3BF] disabled:bg-[#C9C2B2]" onClick={() => setCount(Math.min(max, count + 1))} disabled={busy || count >= max} aria-label="زيادة"><Plus size={30} className="mx-auto" /></button>
          </div>
          <span className="text-[13px] text-ink-600">{p.settings.partial ? `الحد الأقصى الآن: ${max} · بعد التأكيد يبقى ${max - count}` : 'الحضور الجزئي معطّل: يُسجَّل كامل العدد'}</span>
        </div>
        {err && <div className="rounded-xl bg-err-bg text-err-text p-3 text-sm" role="alert">{err}</div>}
        <div className="mt-auto flex flex-col gap-2.5">
          <button className="mbtn bg-navy-900 text-ivory disabled:opacity-70" disabled={busy || !online} onClick={() => send(method, count)}>
            {busy ? <><Spinner size={22} />جارٍ التسجيل…</> : <><Check size={22} color="var(--g)" strokeWidth={2.4} />تأكيد دخول {count}</>}</button>
          <button className="mbtn mbtn-sm border border-line-2 disabled:opacity-50" disabled={busy} onClick={onDone}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}

/** Revoked / invalid / expired / replaced / archived. Never shows internal details for invalid codes. */
export function RejectScreen({ result, onDone }: { result: Exclude<ScanResult, Valid>; onDone: () => void }) {
  const cfg = {
    invalid: { t: 'رمز غير صالح', bg: '#B23A3A', d: 'هذا الرمز لا ينتمي لهذا الحفل أو تعرّض للتلف. لأسباب أمنية لا نعرض أي تفاصيل إضافية.' },
    revoked: { t: 'الرمز ملغى', bg: '#B23A3A', d: 'ألغى المالك هذه الدعوة ولا يمكن استخدامها للدخول.' },
    replaced: { t: 'رمز قديم', bg: '#B23A3A', d: 'جُدِّد رمز هذه الدعوة. فقط الرمز الأحدث يعمل؛ اطلب من الضيف الصورة الجديدة.' },
    expired: { t: 'الرمز منتهي', bg: '#3A4152', d: 'انتهت صلاحية هذا الرمز حسب إعدادات الحفل.' },
    archived: { t: 'الدعوة مؤرشفة', bg: '#3A4152', d: 'هذه الدعوة مؤرشفة ولا يمكن تسجيل دخولها.' },
  }[result.status];
  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      <ResultHead bg={cfg.bg} fg="#fff" icon={result.status === 'expired' ? <Clock size={24} /> : <X size={24} strokeWidth={2.6} />} iconBg="#fff" iconFg={cfg.bg} title={cfg.t}
        name={result.status === 'invalid' ? 'لا يطابق أي دعوة' : result.guest?.name ?? ''} sub={result.status === 'invalid' ? 'تحقّق من أن الضيف يعرض الصورة الصحيحة' : `${result.guest?.code} · ${result.guest?.category}`} />
      <div className="p-5 flex flex-col gap-3.5 flex-1">
        <p className="text-[15.5px] leading-8">{cfg.d}</p>
        {result.status === 'invalid' && (
          <div className="card !rounded-[20px] flex flex-col gap-2.5"><b>ماذا تفعل؟</b>
            {['اطلب من الضيف رفع سطوع الشاشة وأعد المسح', 'جرّب البحث اليدوي بالاسم أو الهاتف', 'إن لم يُعثر عليه، استدعِ مدير الاستقبال'].map((x, i) => <div key={i} className="flex gap-2.5 text-sm leading-6 text-ink-600"><span className="num text-gold-text font-bold">{i + 1}.</span>{x}</div>)}</div>
        )}
        {result.status === 'revoked' && result.revokedAt && <div className="card !rounded-[20px] !py-1.5"><div className="kv !py-3 text-[15px]"><span>أُلغي</span><b>{fmtT(result.revokedAt)}</b></div><div className="kv !py-3 text-[15px]"><span>بواسطة</span><b>{result.revokedBy}</b></div></div>}
        <div className="flex gap-2.5 bg-err-bg rounded-[14px] p-3.5 text-[13.5px] leading-6 text-err-text"><ShieldCheck size={18} className="flex-none mt-0.5" />سُجِّلت المحاولة بدون حفظ الرمز. لا يمكن تجاوز هذه الحالة من حساب الموظف.</div>
        <div className="mt-auto flex flex-col gap-2.5">
          <button className="mbtn bg-navy-900 text-ivory" onClick={onDone}><ScanLine size={22} color="var(--g)" />امسح التالي</button>
          <Link href="/check-in/manual" className="mbtn mbtn-sm border border-line-2"><Search size={19} />بحث يدوي</Link>
        </div>
      </div>
    </div>
  );
}

export function RecentList({ p }: { p: ReceptionProps }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex justify-between text-[13px] text-[#9AA0B4]"><span>آخر الدخولات</span><span>اليوم عبرك: <b className="num text-[#F2E3BF]">{p.todayCount}</b></span></div>
      {p.recent.length === 0 && <div className="text-[13px] text-[#7F869C] py-2">لم تسجّل أي دخول بعد</div>}
      {p.recent.map((r) => (
        <div key={r.id} className="flex justify-between items-center rounded-[14px] px-3.5 py-2.5 text-sm bg-white/5 border border-white/5">
          <span className="flex items-center gap-2"><CheckCircle2 size={16} color="#7FE0AC" />{r.name}</span><span className="num text-[13px] text-[#9FE0BD]" dir="ltr">+{r.count} · {fmtT(r.at)}</span>
        </div>
      ))}
    </section>
  );
}

export { ChevronLeft };
