'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, Download, Sparkles, MoreHorizontal, MessageCircle } from 'lucide-react';
import { useInviteSender, type InviteEvent } from '@/components/invite-actions';
import { GuestRowMenu, type ManageCan } from '@/components/guests/guest-manage';
import type { DisplayQrStatus } from '@/lib/types';
import { AttCell, Avatar, CatDot, QrBadge } from '@/components/ui';
import { Modal, useToast } from '@/components/client';
import { archiveGuestAction, bulkGenerateAction } from '@/lib/actions';

export interface GuestRow { id: string; code: string; name: string; phone: string; cat: string; catColor: string; allowed: number; checked: number; status: DisplayQrStatus; last: string; archived: boolean; normalizedPhone: string; token: string | null; invitedAt: string | null }

export function GuestTable({ rows, canGenerate, canArchive, event, base, can }: { rows: GuestRow[]; canGenerate: boolean; canArchive: boolean; event: InviteEvent; base: string; can: ManageCan }) {
  const menu = (r: GuestRow) => <GuestRowMenu g={{ id: r.id, name: r.name, code: r.code, hasActive: r.status === 'active' || r.status === 'partial' || r.status === 'used', attended: r.checked, archived: r.archived }} can={can} />;
  const sender = useInviteSender(event, base, 'invite');
  const wa = (r: GuestRow, big = false) => r.token ? (
    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); sender.sendWa(r, !!r.invitedAt); }}
      className={big ? 'w-10 h-10 rounded-full flex-none flex items-center justify-center text-white' : 'btn btn-sm !text-white'} style={{ background: r.invitedAt ? '#7DBF98' : '#1F9D5C' }}
      aria-label={`إرسال الدعوة لـ ${r.name} على واتساب`} title={r.invitedAt ? 'أُرسلت · إرسال مرة ثانية' : 'إرسال الدعوة على واتساب'}>
      <MessageCircle size={big ? 19 : 15} />{!big && (r.invitedAt ? 'أُرسلت' : 'واتساب')}
    </button>
  ) : null;
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const [generated, setGenerated] = useState<{ code: string; name: string; dataUrl: string }[] | null>(null);
  const toast = useToast();
  const router = useRouter();
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const all = rows.length > 0 && rows.every((r) => sel.has(r.id));

  const bulkGenerate = () => start(async () => {
    const ids = rows.filter((r) => sel.has(r.id) && r.status === 'none').map((r) => r.id);
    if (!ids.length) { toast({ tone: 'warn', title: 'كل الدعوات المحددة لديها رموز', desc: 'استخدم «تجديد» من صفحة الضيف' }); return; }
    const res = await bulkGenerateAction(ids);
    if (res.ok) { setGenerated(res.data!); setSel(new Set()); router.refresh(); } else toast({ tone: 'err', title: res.error });
  });
  const bulkArchive = () => start(async () => {
    for (const id of sel) await archiveGuestAction(id, true);
    toast({ tone: 'ok', title: `أُرشفت ${sel.size} دعوة` });
    setSel(new Set()); router.refresh();
  });

  return (
    <>
      {sel.size > 0 && (
        <div className="mx-4 mb-2.5 rounded-xl bg-navy-900 text-ivory px-3.5 py-2 flex flex-wrap items-center gap-2.5 text-[13px]">
          <b>{sel.size} محدّدة</b>
          <div className="flex gap-1.5 ms-auto">
            {canGenerate && <button className="btn btn-sm bg-white/10 text-ivory" onClick={bulkGenerate} disabled={pending}><Sparkles size={15} />توليد رموز</button>}
            {canArchive && <button className="btn btn-sm bg-white/10 text-[#F2B8B8]" onClick={bulkArchive} disabled={pending}><Archive size={15} />أرشفة</button>}
            <button className="btn btn-sm btn-ghost text-ivory" onClick={() => setSel(new Set())}>إلغاء التحديد</button>
          </div>
        </div>
      )}
      {/* phones: one tappable card per guest */}
      <ul className="md:hidden flex flex-col divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 px-4 py-3">
            <Link href={`/guests/${r.id}`} className="flex-1 min-w-0 flex items-center gap-3 active:opacity-70">
              <Avatar name={r.name} id={r.id} size={40} />
              <div className="flex-1 min-w-0">
                <b className="block truncate">{r.name}</b>
                <div className="text-[12px] text-ink-500 flex items-center gap-1.5 truncate"><span className="font-mono">{r.code}</span>·<CatDot color={r.catColor} name={r.cat} /></div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <QrBadge status={r.status} />
                <span className="num text-[12.5px] text-ink-600"><b className="text-ink-900">{r.checked}</b> / {r.allowed}</span>
              </div>
            </Link>
            {wa(r, true)}
            {menu(r)}
          </li>
        ))}
      </ul>
      <div className="hidden md:block overflow-x-auto">
        <table className="tbl min-w-[900px]">
          <thead><tr>
            <th className="w-10"><input type="checkbox" className="cbx" checked={all} onChange={() => setSel(all ? new Set() : new Set(rows.map((r) => r.id)))} aria-label="تحديد الكل" /></th>
            <th>الضيف</th><th className="text-end">الهاتف</th><th>الفئة</th><th className="text-center">مسموح</th><th>الحضور</th><th>حالة QR</th><th>آخر دخول</th><th className="text-end">إجراءات</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={sel.has(r.id) ? 'sel' : ''}>
                <td><input type="checkbox" className="cbx" checked={sel.has(r.id)} onChange={() => toggle(r.id)} aria-label={`تحديد ${r.name}`} /></td>
                <td><Link href={`/guests/${r.id}`} className="flex items-center gap-2.5"><Avatar name={r.name} id={r.id} size={34} /><div><div className="font-semibold">{r.name}</div><div className="text-xs text-ink-500 font-mono">{r.code}</div></div></Link></td>
                <td className="num text-end text-ink-600 text-[13px]"><span dir="ltr">{r.phone || '—'}</span></td>
                <td><CatDot color={r.catColor} name={r.cat} /></td>
                <td className="num font-bold text-center">{r.allowed}</td>
                <td><AttCell allowed={r.allowed} checked={r.checked} /></td>
                <td><QrBadge status={r.status} /></td>
                <td className="text-ink-500 text-[12.5px]">{r.last}</td>
                <td className="text-end"><span className="inline-flex items-center gap-1">{wa(r)}{menu(r)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!generated} onClose={() => setGenerated(null)} title={`تم توليد ${generated?.length ?? 0} رمز`} sub="أرسل البطاقات للضيوف من صفحة «إرسال الدعوات»." icon={<Sparkles size={22} />} iconTone="ok" width={720}
        footer={<button className="btn btn-pri" onClick={() => setGenerated(null)}>تم</button>}>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {generated?.map((g) => (
            <a key={g.code} href={g.dataUrl} download={`${g.code}.png`} className="border border-line rounded-2xl p-3 flex flex-col items-center gap-1.5 hover:bg-ivory">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.dataUrl} alt={`رمز ${g.name}`} className="w-28 h-28" />
              <b className="text-[13px] text-center">{g.name}</b><span className="font-mono text-[11px] text-ink-500">{g.code}</span>
              <span className="btn btn-sm btn-sec mt-1"><Download size={14} />PNG</span>
            </a>
          ))}
        </div>
      </Modal>
    </>
  );
}
