'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, useTransition, type ReactNode } from 'react';
import {
  LayoutGrid, Users, UserPlus, Folder, QrCode, Sparkles, ScanLine, Search, SquareCheckBig, UserRound, Shield, ChartColumn, History, Settings,
  CircleUser, LogOut, Globe, Bell, X, Send, Printer, ChevronDown, type LucideIcon,
} from 'lucide-react';
import clsx from 'clsx';
import type { NavGroup } from '@/lib/permissions';
import type { Locale } from '@/lib/types';
import { logoutAction, setLocaleAction } from '@/lib/actions';
import { Crest } from './ui';
import { InstallApp } from './install-app';

const ICONS: Record<string, LucideIcon> = { Send, Printer, LayoutGrid, Users, UserPlus, Folder, QrCode, Sparkles, ScanLine, Search, SquareCheckBig, UserRound, Shield, ChartColumn, History, Settings, CircleUser };

export interface ShellProps {
  nav: NavGroup[];
  counts: Record<string, number>;
  user: { name: string; role: string; initial: string };
  wedding: { name: string; date: string; venue: string; monogram: string };
  locale: Locale;
  labels: { search: string; live: string; eventLive: string; otherLang: string; logout: string };
  children: ReactNode;
}

function SideNav({ nav, counts, locale, onNavigate }: Pick<ShellProps, 'nav' | 'counts' | 'locale'> & { onNavigate?: () => void }) {
  const path = usePathname();
  const sp = useSearchParams();
  const full = path + (sp.toString() ? `?${sp}` : '');
  const isOn = (href: string) => {
    if (href.includes('?')) return full === href;
    if (href === '/guests') return path === '/guests' || (/^\/guests\/[^/]+/.test(path) && !['/guests/new', '/guests/categories', '/guests/import'].includes(path));
    if (href === '/check-in') return path === '/check-in';
    if (href === '/qr-codes') return path === '/qr-codes' && !sp.get('filter');
    return path === href || path.startsWith(href + '/');
  };
  const link = (i: ShellProps['nav'][number]['items'][number]) => {
    const Icon = ICONS[i.icon] ?? LayoutGrid;
    const c = i.countKey ? counts[i.countKey] : undefined;
    return (
      <Link key={i.href} href={i.href} onClick={onNavigate} className={clsx('nav-link', isOn(i.href) && 'on')} aria-current={isOn(i.href) ? 'page' : undefined}>
        <Icon size={18} strokeWidth={1.7} />{locale === 'ar' ? i.ar : i.en}
        {c !== undefined && c > 0 && <span className="ms-auto text-[11px] bg-white/10 rounded-full px-2 num">{c}</span>}
      </Link>
    );
  };
  const all = nav.flatMap((g) => g.items);
  // short menus (reception staff, viewers) stay flat; long ones show the main pages and fold the rest under «المزيد»
  const simple = all.length <= 7;
  const main = simple ? all : all.filter((i) => i.main);
  const more = simple ? [] : nav.map((g) => ({ ...g, items: g.items.filter((i) => !i.main) })).filter((g) => g.items.length);
  const moreActive = more.some((g) => g.items.some((i) => isOn(i.href)));
  return (
    <nav className="flex flex-col gap-px flex-1 overflow-y-auto -mx-1 px-1" aria-label={locale === 'ar' ? 'القائمة الرئيسية' : 'Main navigation'}>
      <div className="h-2" />
      {main.map(link)}
      {more.length > 0 && (
        <details className="mt-3 group" open={moreActive}>
          <summary className="nav-link cursor-pointer list-none select-none !text-[#9AA0B4]"><ChevronDown size={17} className="transition-transform group-open:rotate-180" />{locale === 'ar' ? 'المزيد' : 'More'}</summary>
          {more.map((g) => (
            <div key={g.en}>
              <div className="nav-grp">{locale === 'ar' ? g.ar : g.en}</div>
              {g.items.map(link)}
            </div>
          ))}
        </details>
      )}
    </nav>
  );
}

function SidebarInner(p: ShellProps & { onNavigate?: () => void }) {
  return (
    <>
      <div className="flex items-center gap-3 px-1.5 pb-3.5 border-b border-white/10">
        <Crest size={46} text={p.wedding.monogram} />
        <div className="min-w-0"><b className="block text-ivory font-display text-[19px] leading-tight truncate">{p.wedding.name}</b><small className="text-[#9AA0B4] text-xs">{p.wedding.date}</small></div>
      </div>
      <div className="mx-1 rounded-[14px] px-3.5 py-3 flex items-center gap-2.5 border border-gold/20" style={{ background: 'linear-gradient(135deg,rgb(var(--c-n800)),rgb(var(--c-n700)))' }}>
        <span className="w-2 h-2 rounded-full bg-[#46D493]" style={{ boxShadow: '0 0 0 4px #46D49326' }} />
        <div><b className="text-ivory text-[13px] font-semibold">{p.labels.eventLive}</b><small className="block text-[#9AA0B4] text-[11.5px]">{p.wedding.venue}</small></div>
      </div>
      <SideNav nav={p.nav} counts={p.counts} locale={p.locale} onNavigate={p.onNavigate} />
      <div className="flex items-center gap-2.5 pt-3 px-2 border-t border-white/10">
        <span className="w-[38px] h-[38px] rounded-full bg-gold text-navy-900 font-semibold flex items-center justify-center">{p.user.initial}</span>
        <div className="min-w-0 flex-1"><b className="block text-ivory text-[13px] truncate">{p.user.name}</b><small className="text-[#9AA0B4] text-[11.5px]">{p.user.role}</small></div>
        <form action={logoutAction}><button className="text-[#9AA0B4] hover:text-ivory p-1.5" aria-label={p.labels.logout} title={p.labels.logout}><LogOut size={18} className="ltr:rotate-180" /></button></form>
      </div>
    </>
  );
}

/** best nav match for the current path (longest prefix) */
function useCurrent(nav: ShellProps['nav']) {
  const path = usePathname();
  const items = nav.flatMap((g) => g.items);
  return items.filter((i) => { const h = i.href.split('?')[0]; return path === h || path.startsWith(h + '/'); })
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/** Phone: app-style bottom tabs (main pages + a big scanner button) and a «المزيد» sheet with everything else. */
function BottomTabs(p: ShellProps & { onMore: () => void; moreOpen: boolean }) {
  const path = usePathname();
  const items = p.nav.flatMap((g) => g.items);
  const has = (h: string) => items.find((i) => i.href === h);
  const scanner = has('/check-in');
  const pool = ['/dashboard', '/guests', '/invitations', '/attendance', '/staff', '/settings', '/reports'].map(has).filter(Boolean) as typeof items;
  const side = pool.slice(0, scanner ? 3 : 4);
  const tabs = scanner ? [side[0], side[1], scanner, side[2]].filter(Boolean) : side;
  const on = (h: string) => { const b = h.split('?')[0]; return path === b || path.startsWith(b + '/'); };
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-line safe-b" aria-label="التنقل السريع">
      <div className="flex items-end justify-around h-[64px] px-1">
        {tabs.map((i) => {
          const Icon = ICONS[i.icon] ?? LayoutGrid;
          if (i.href === '/check-in') return (
            <Link key={i.href} href={i.href} className="flex flex-col items-center -mt-6 w-[72px]" aria-label={i.ar}>
              <span className="w-[58px] h-[58px] rounded-full bg-navy-900 text-gold flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(0,0,0,0.45)] border-4 border-ivory"><ScanLine size={26} strokeWidth={1.8} /></span>
              <span className="text-[11px] font-semibold mt-0.5 text-ink-900">الماسح</span>
            </Link>
          );
          const short = i.ar.replace('لوحة التحكم', 'الرئيسية').replace('إرسال الدعوات', 'الدعوات').replace('سجلات الحضور', 'الحضور');
          return (
            <Link key={i.href} href={i.href} className={clsx('flex flex-col items-center justify-center gap-1 h-full w-[68px] text-[11px]', on(i.href) && !p.moreOpen ? 'text-navy-900 font-bold' : 'text-ink-500')} aria-current={on(i.href) ? 'page' : undefined}>
              <span className={clsx('w-12 h-7 rounded-full flex items-center justify-center', on(i.href) && !p.moreOpen && 'bg-gold-tint')}><Icon size={20} strokeWidth={on(i.href) ? 2.2 : 1.7} /></span>{short}
            </Link>
          );
        })}
        <button type="button" onClick={p.onMore} className={clsx('flex flex-col items-center justify-center gap-1 h-full w-[68px] text-[11px]', p.moreOpen ? 'text-navy-900 font-bold' : 'text-ink-500')} aria-expanded={p.moreOpen}>
          <span className={clsx('w-12 h-7 rounded-full flex items-center justify-center', p.moreOpen && 'bg-gold-tint')}><LayoutGrid size={20} /></span>المزيد
        </button>
      </div>
    </nav>
  );
}

function MoreSheet(p: ShellProps & { onClose: () => void }) {
  const [pending, start] = useTransition();
  const path = usePathname();
  return (
    <div className="lg:hidden fixed inset-0 z-[45]" role="dialog" aria-modal="true" aria-label="المزيد">
      <div className="absolute inset-0 bg-black/45" onClick={p.onClose} />
      <div className="absolute inset-x-0 bottom-0 bg-ivory rounded-t-[26px] max-h-[86vh] overflow-y-auto pb-[calc(84px+env(safe-area-inset-bottom))] shadow-2xl">
        <div className="sticky top-0 bg-ivory pt-2.5 pb-3 px-5 z-10">
          <div className="w-10 h-1.5 rounded-full bg-line-2 mx-auto mb-3" />
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-full bg-gold text-navy-900 font-semibold flex items-center justify-center text-[17px]">{p.user.initial}</span>
            <div className="flex-1 min-w-0"><b className="block truncate">{p.user.name}</b><small className="text-ink-500 text-[12px]">{p.user.role}</small></div>
            <button className="ibtn" onClick={p.onClose} aria-label="إغلاق"><X size={19} /></button>
          </div>
        </div>
        <div className="px-4 flex flex-col gap-4">
          {p.nav.map((g) => (
            <div key={g.en}>
              <div className="text-[12px] text-ink-500 font-semibold px-1 mb-2">{g.ar}</div>
              <div className="grid grid-cols-3 gap-2.5">
                {g.items.map((i) => {
                  const Icon = ICONS[i.icon] ?? LayoutGrid;
                  const c = i.countKey ? p.counts[i.countKey] : undefined;
                  const on = path === i.href.split('?')[0];
                  return (
                    <Link key={i.href} href={i.href} onClick={p.onClose} className={clsx('relative rounded-2xl bg-white border p-3 flex flex-col items-center gap-2 text-center min-h-[86px] justify-center', on ? 'border-gold' : 'border-line')}>
                      <span className="w-10 h-10 rounded-xl bg-gold-tint text-gold-text flex items-center justify-center"><Icon size={20} /></span>
                      <span className="text-[12px] leading-tight font-medium">{i.ar}</span>
                      {c !== undefined && c > 0 && <span className="absolute top-1.5 end-1.5 text-[10.5px] bg-navy-900 text-ivory rounded-full px-1.5 num">{c}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="card !p-2 flex flex-col">
            <InstallApp variant="row" />
            <button className="flex items-center gap-3 px-3 py-3 text-[14.5px]" disabled={pending} onClick={() => start(() => setLocaleAction(p.locale === 'ar' ? 'en' : 'ar'))}><Globe size={19} className="text-gold-text" />{p.labels.otherLang}</button>
            <form action={logoutAction}><button className="w-full flex items-center gap-3 px-3 py-3 text-[14.5px] text-err"><LogOut size={19} className="ltr:rotate-180" />{p.labels.logout}</button></form>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AppShell(p: ShellProps) {
  const [more, setMore] = useState(false);
  const [pending, start] = useTransition();
  const current = useCurrent(p.nav);
  const path = usePathname();
  useEffect(() => { setMore(false); }, [path]);
  return (
    <div className="min-h-screen flex">
      <aside className="side hidden lg:flex w-[272px] flex-none flex-col gap-3.5 px-4 pt-5 pb-4 sticky top-0 h-screen">
        <SidebarInner {...p} />
      </aside>
      <div className="flex-1 min-w-0 flex flex-col">
        {/* phone: app bar */}
        <header className="lg:hidden flex-none sticky top-0 z-30 bg-navy-900 text-ivory safe-t">
          <div className="h-[56px] flex items-center gap-3 px-4">
            <Crest size={34} text={p.wedding.monogram} />
            <div className="min-w-0 flex-1"><b className="block truncate text-[16px]">{current ? current.ar : p.wedding.name}</b><small className="block truncate text-[11px] text-[#9AA0B4]">{p.wedding.name}</small></div>
            <Link href="/guests" className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center" aria-label={p.labels.search}><Search size={19} /></Link>
            <button type="button" onClick={() => setMore(true)} className="w-10 h-10 rounded-full bg-gold text-navy-900 font-semibold flex items-center justify-center" aria-label="حسابي والمزيد">{p.user.initial}</button>
          </div>
        </header>
        {/* desktop: top bar */}
        <header className="hidden lg:flex h-[68px] flex-none items-center gap-3 px-8 border-b border-line bg-ivory/90 backdrop-blur sticky top-0 z-30">
          <Link href="/guests" className="flex items-center gap-2.5 bg-white border border-line rounded-xl h-[42px] px-3.5 w-[400px] max-w-full text-ink-500 text-[13.5px]">
            <Search size={18} />{p.labels.search}<kbd className="ms-auto text-[11px] border border-line-2 rounded-md px-1.5 bg-ivory num">⌘K</kbd>
          </Link>
          <div className="flex-1" />
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold bg-ok-bg text-ok-text"><i className="w-[7px] h-[7px] rounded-full bg-ok" />{p.labels.live}</span>
          <button className="h-[42px] rounded-xl border border-line bg-white flex items-center gap-2 px-3 text-[13px]" disabled={pending}
            onClick={() => start(() => setLocaleAction(p.locale === 'ar' ? 'en' : 'ar'))}><Globe size={17} />{p.labels.otherLang}</button>
          <Link href="/activity-log" className="ibtn" aria-label="الإشعارات"><Bell size={19} /><span className="absolute top-2 end-2.5 w-2 h-2 rounded-full bg-[#C0533F] border-2 border-white" /></Link>
        </header>
        <main className="flex-1 min-w-0 px-4 lg:px-8 pt-4 lg:pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-6 flex flex-col gap-4">{p.children}</main>
      </div>
      {more && <MoreSheet {...p} onClose={() => setMore(false)} />}
      <BottomTabs {...p} onMore={() => setMore((v) => !v)} moreOpen={more} />
    </div>
  );
}
