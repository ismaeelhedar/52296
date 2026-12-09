import Link from 'next/link';
import { Users, Download, Plus, Printer, Search, Send, Upload } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { normalizeName } from '@/lib/normalize';
import { fmtTime } from '@/lib/format';
import type { DisplayQrStatus } from '@/lib/types';
import { EmptyState, LinkBtn, PageHead } from '@/components/ui';
import { GuestTable, type GuestRow } from './guest-table';
import { QuickAdd } from './quick-add';
import { inviteEvent, siteBase } from '@/lib/invite-server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الضيوف' };

const TABS = [
  { k: 'all', l: 'الكل' }, { k: 'none_arrived', l: 'لم يحضروا' }, { k: 'partial', l: 'حضور جزئي' }, { k: 'complete', l: 'مكتمل' }, { k: 'no_qr', l: 'بلا رمز' }, { k: 'archived', l: 'مؤرشف' },
] as const;
const PER = 25;

export default async function GuestsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const s = await requirePermission('guests.view');
  const sp = await searchParams;
  const st = db();
  const sm = summaries();
  const tab = sp.tab ?? 'all';
  const q = (sp.q ?? '').trim();
  const cat = sp.cat ?? '';
  const qrf = (sp.qr ?? '') as DisplayQrStatus | '';
  const page = Math.max(1, Number(sp.page ?? 1));

  const base = st.guests.filter((g) => (tab === 'archived' ? !!g.archivedAt : !g.archivedAt));
  const count = (k: string) => st.guests.filter((g) => {
    const x = sm.get(g.id)!;
    if (k === 'archived') return !!g.archivedAt;
    if (g.archivedAt) return false;
    return k === 'all' || (k === 'none_arrived' && x.checkedIn === 0) || (k === 'partial' && x.display === 'partial') || (k === 'complete' && x.display === 'used') || (k === 'no_qr' && x.display === 'none');
  }).length;

  const term = normalizeName(q);
  const digits = q.replace(/\D/g, '');
  const filtered = base.filter((g) => {
    const x = sm.get(g.id)!;
    if (tab === 'none_arrived' && x.checkedIn > 0) return false;
    if (tab === 'partial' && x.display !== 'partial') return false;
    if (tab === 'complete' && x.display !== 'used') return false;
    if (tab === 'no_qr' && x.display !== 'none') return false;
    if (cat && g.categoryId !== cat) return false;
    if (qrf && x.display !== qrf) return false;
    if (q && !(g.normalizedName.includes(term) || g.code.toLowerCase().includes(q.toLowerCase()) || (digits.length >= 3 && g.normalizedPhone.includes(digits.replace(/^0/, ''))))) return false;
    return true;
  });
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const canSend = s.permissions.has('qr.download');
  const rows: GuestRow[] = filtered.slice((page - 1) * PER, page * PER).map((g) => {
    const x = sm.get(g.id)!;
    const c = st.categories.find((c) => c.id === g.categoryId);
    const tok = canSend && x.qr?.status === 'active' ? x.qr.demoPlainToken ?? null : null; // only for people allowed to send cards
    return { id: g.id, code: g.code, name: g.fullName, phone: g.phone, cat: c?.nameAr ?? '—', catColor: c?.color ?? '#999', allowed: g.allowed, checked: x.checkedIn, status: x.display, last: x.lastTx ? fmtTime(x.lastTx.at) : '—', archived: !!g.archivedAt,
      normalizedPhone: g.normalizedPhone, token: tok, invitedAt: g.invitedAt ?? null };
  });
  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v !== undefined && v !== '' ) as [string, string][]);
    return `/guests?${p}`;
  };
  const allowedTotal = st.guests.filter((g) => !g.archivedAt).reduce((a, g) => a + g.allowed, 0);

  return (
    <>
      <PageHead crumbs={['إدارة الضيوف', 'كل الضيوف']} title="الضيوف" desc={`${count('all')} دعوة · ${allowedTotal} شخصاً مسموحاً · ${st.categories.filter((c) => !c.archived).length} فئات`}
        actions={<>
          {s.permissions.has('guests.create') && <LinkBtn href="/guests/import"><Upload size={18} />استيراد</LinkBtn>}
          {s.permissions.has('guests.export') && <a className="btn btn-sec max-md:hidden" href="/api/export/guests"><Download size={18} />تصدير</a>}
          <LinkBtn href="/print/guests" className="max-md:hidden"><Printer size={18} />قائمة للطباعة</LinkBtn>
          {s.permissions.has('qr.download') && <LinkBtn href="/invitations" className="max-md:hidden"><Send size={18} />إرسال الدعوات</LinkBtn>}
          {s.permissions.has('guests.create') && <LinkBtn href="/guests/new" variant="pri"><Plus size={18} />ضيف جديد</LinkBtn>}
        </>} />
      {s.permissions.has('guests.create') && tab !== 'archived' && <QuickAdd cats={st.categories.filter((c) => !c.archived).map((c) => ({ id: c.id, nameAr: c.nameAr }))} maxAllowed={st.settings.maxAllowed} />}
      <section className="card !p-0 overflow-hidden">
        <div className="px-4 pt-1"><div className="tabs">{TABS.map((t) => <Link key={t.k} href={qs({ tab: t.k, page: 1 })} className={tab === t.k ? 'on' : ''}>{t.l} <b className="num font-semibold text-ink-500 text-xs">{count(t.k)}</b></Link>)}</div></div>
        <form className="flex flex-wrap gap-2 items-center px-4 py-3.5" action="/guests">
          <input type="hidden" name="tab" value={tab} />
          <div className="relative w-full sm:w-[300px]"><Search size={17} className="absolute top-2.5 start-3 text-ink-500" />
            <input name="q" defaultValue={q} className="inp !h-[38px] ps-9 text-[13px]" placeholder="اسم، جزء من الاسم، هاتف، أو رمز" aria-label="بحث" /></div>
          <select name="cat" defaultValue={cat} className="chip !pe-8" aria-label="الفئة"><option value="">الفئة: الكل</option>{st.categories.filter((c) => !c.archived).map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}</select>
          <select name="qr" defaultValue={qrf} className="chip !pe-8" aria-label="حالة QR"><option value="">حالة QR: الكل</option><option value="none">غير مولَّد</option><option value="active">فعّال</option><option value="partial">جزئي</option><option value="used">مكتمل</option><option value="revoked">ملغى</option></select>
          <button className="btn btn-sm btn-pri">تطبيق</button>
          {(q || cat || qrf) && <Link href={qs({ q: '', cat: '', qr: '', page: 1 })} className="btn btn-sm btn-ghost">مسح الفلاتر</Link>}
        </form>
        {rows.length ? (
          <GuestTable rows={rows} canGenerate={s.permissions.has('qr.generate')} canArchive={s.permissions.has('guests.archive')} event={inviteEvent(st.settings)} base={await siteBase()}
            can={{ edit: s.permissions.has('guests.edit'), revoke: s.permissions.has('qr.revoke'), generate: s.permissions.has('qr.generate'), del: s.permissions.has('guests.delete'), archive: s.permissions.has('guests.archive') }} />
        ) : (
          <EmptyState icon={st.guests.length ? <Search size={36} /> : <Users size={36} />} title={st.guests.length ? 'لا توجد نتائج' : 'لنبدأ قائمة الضيوف'}
            desc={st.guests.length ? 'جرّب جزءاً من الاسم أو رقم الهاتف أو رمز الدعوة، أو امسح الفلاتر.' : 'اكتب أول ضيف بسطر «إضافة سريعة» فوق واضغط Enter، أو استورد قائمتك من ملف Excel دفعة وحدة.'}
            action={s.permissions.has('guests.create') && !st.guests.length ? <><LinkBtn href="/guests/import" variant="pri"><Upload size={18} />استيراد من Excel</LinkBtn><LinkBtn href="/guests/new"><Plus size={18} />ضيف بالتفصيل</LinkBtn></> : undefined} />
        )}
        <div className="flex justify-between items-center px-4 py-2.5 border-t border-line text-[12.5px] text-ink-500">
          <span>عرض {filtered.length ? (page - 1) * PER + 1 : 0}–{Math.min(page * PER, filtered.length)} من {filtered.length}</span>
          <div className="flex gap-1.5 items-center">
            {page > 1 && <Link className="btn btn-sm btn-ghost" href={qs({ page: page - 1 })}>السابق</Link>}
            <span className="btn btn-sm btn-sec num">{page} / {pages}</span>
            {page < pages && <Link className="btn btn-sm btn-ghost" href={qs({ page: page + 1 })}>التالي</Link>}
          </div>
        </div>
      </section>
    </>
  );
}
