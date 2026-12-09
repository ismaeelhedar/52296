import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Undo2 } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { fmtDateTime, METHOD_LABEL, QR_LABEL } from '@/lib/format';
import { Avatar, Badge, Card, CatDot } from '@/components/ui';
import { QrPanel } from './qr-panel';
import { GuestManagePanel } from '@/components/guests/guest-manage';
import { CardThumb, GuestActions } from './guest-actions';
import { inviteEvent, siteBase } from '@/lib/invite-server';

export const dynamic = 'force-dynamic';

const EVT: Record<string, string> = { generated: 'وُلِّد', downloaded: 'نُزِّل', regenerated: 'جُدِّد', revoked: 'أُلغي', scan_success: 'مسح ناجح', scan_duplicate: 'مسح مكرر', scan_revoked: 'محاولة برمز ملغى', scan_invalid: 'مسح غير صالح', scan_expired: 'مسح رمز منتهي', expired: 'انتهى' };

export default async function GuestDetails({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requirePermission('guests.view');
  const st = db();
  const g = st.guests.find((x) => x.id === id);
  if (!g) notFound();
  const sm = summaries().get(g.id)!;
  const cat = st.categories.find((c) => c.id === g.categoryId);
  const name = (uid: string) => st.users.find((u) => u.id === uid)?.fullName ?? '—';
  const txs = st.tx.filter((t) => t.guestId === g.id).sort((a, b) => b.at.localeCompare(a.at));
  const qrIds = new Set(st.qr.filter((q) => q.guestId === g.id).map((q) => q.id));
  const events = st.qrEvents.filter((e) => e.qrId && qrIds.has(e.qrId)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const tone = { none: 'mu', active: 'in', partial: 'wa', used: 'ok', revoked: 'er', expired: 'dk' } as const;
  const demo = !process.env.NEXT_PUBLIC_SUPABASE_URL;
  const event = inviteEvent(st.settings);
  const target = { id: g.id, code: g.code, name: g.fullName, normalizedPhone: g.normalizedPhone, allowed: g.allowed,
    token: s.permissions.has('qr.download') && sm.qr?.status === 'active' ? sm.qr.demoPlainToken ?? null : null };

  return (
    <>
      <nav className="hidden lg:block text-[12.5px] text-ink-500"><Link href="/guests">إدارة الضيوف</Link> · <Link href="/guests">كل الضيوف</Link> · {g.fullName}</nav>
      <section className="card card-dark flex flex-wrap items-center gap-5 !px-6">
        <Avatar name={g.fullName} id={g.id} size={72} gold />
        <div className="flex-1 min-w-[260px]">
          <div className="flex flex-wrap items-center gap-2.5"><h1 className="disp text-[26px] sm:text-[32px]">{g.fullName}</h1><Badge tone={tone[sm.display]}>{QR_LABEL[sm.display].ar}</Badge>{g.archivedAt && <Badge tone="dk">مؤرشف</Badge>}</div>
          <div className="flex flex-wrap gap-4 text-[13px] text-[#C9CCD6] mt-1.5">
            <span className="font-mono text-gold">{g.code}</span>{cat && <CatDot color={cat.color} name={cat.nameAr} />}<span dir="ltr" className="num">{g.phone || '—'}</span><span>أُضيف {fmtDateTime(g.createdAt)} بواسطة {name(g.createdBy)}</span>
          </div>
        </div>
        <div className="flex gap-2.5 w-full sm:w-auto">
          {[[g.allowed, 'مسموح', '#FBF8F1', '#FFFFFF1F'], [sm.checkedIn, 'حضروا', '#7FE0AC', '#7FE0AC55'], [sm.remaining, 'متبقٍّ', '#F2E3BF', 'rgb(var(--c-g) / 0.40)']].map(([v, l, c, b]) => (
            <div key={String(l)} className="flex-1 sm:flex-none text-center rounded-2xl px-4 py-2.5 min-w-[84px]" style={{ border: `1px solid ${b}` }}><b className="num text-[26px]" style={{ color: String(c) }}>{v}</b><div className="text-xs text-[#9AA0B4]">{l}</div></div>
          ))}
        </div>
      </section>
      {!g.archivedAt && <GuestActions target={target} event={event} base={await siteBase()} invitedAt={g.invitedAt ?? null} remindedAt={g.remindedAt ?? null}
        can={{ send: s.permissions.has('qr.download'), checkin: s.permissions.has('checkin.manual') && s.permissions.has('guests.search'), edit: s.permissions.has('guests.edit') }} />}

      <div className="grid gap-4 xl:grid-cols-[340px_1fr_1fr]">
        <div className="flex flex-col gap-4">
        <GuestManagePanel g={{ id: g.id, name: g.fullName, code: g.code, hasActive: sm.qr?.status === 'active', attended: sm.checkedIn, archived: !!g.archivedAt }}
          can={{ edit: s.permissions.has('guests.edit'), revoke: s.permissions.has('qr.revoke'), generate: s.permissions.has('qr.generate'), del: s.permissions.has('guests.delete'), archive: s.permissions.has('guests.archive') }} />
        {target.token && <section className="card flex flex-col items-center gap-2"><div className="card-h w-full !mb-0"><h3>بطاقة الدعوة</h3></div><CardThumb target={target} event={event} /></section>}
        <QrPanel guestId={g.id} code={g.code} status={sm.display} hasActive={sm.qr?.status === 'active'} generatedInfo={sm.qr ? `وُلِّد بواسطة ${name(sm.qr.generatedBy)} · ${fmtDateTime(sm.qr.generatedAt)}` : ''}
          revokeInfo={sm.qr?.status === 'revoked' ? `أُلغي ${fmtDateTime(sm.qr.revokedAt!)} · ${sm.qr.revokeReason ?? ''}` : ''}
          can={{ generate: false, regenerate: s.permissions.has('qr.regenerate'), revoke: false, download: s.permissions.has('qr.download') }}
          demoPreview={demo && sm.qr?.status === 'active' && !!sm.qr.demoPlainToken && s.permissions.has('qr.download')} archived={!!g.archivedAt} />

        </div>
        <Card title="سجل الحضور" sub={`${sm.checkedIn} من ${g.allowed}`}>
          {txs.length === 0 && <p className="hint py-2">لم يصل أحد من هذه الدعوة بعد</p>}
          {txs.map((t) => (
            <div key={t.id} className="flex gap-3 py-2.5 border-b border-dashed border-[#EEE6D5] last:border-0">
              <span className="tdot" style={{ background: t.kind === 'reversal' ? '#A86B00' : t.method === 'override' ? '#B23A3A' : '#1F7A4D' }} />
              <div className="flex-1">
                <div className="flex justify-between gap-2"><b className="text-sm">{t.kind === 'reversal' ? `قيد عكسي ${t.count}` : `دخل ${t.count} ${t.count === 1 ? 'شخص' : 'أشخاص'}`}</b>
                  <Badge tone={t.status === 'valid' ? (t.kind === 'reversal' ? 'wa' : 'ok') : 'mu'}>{t.status === 'valid' ? (t.kind === 'reversal' ? 'تصحيح' : 'ناجحة') : t.status === 'corrected' ? 'مُصحَّحة' : 'ملغاة'}</Badge></div>
                <div className="text-[12.5px] text-ink-500 mt-0.5">{fmtDateTime(t.at)} · {METHOD_LABEL[t.method]} · {name(t.employeeId)}</div>
                {t.reason && <div className="text-[12.5px] text-ink-600 mt-0.5">«{t.reason}»</div>}
                <div className="font-mono text-[11.5px] text-ink-500">{t.code}</div>
              </div>
            </div>
          ))}
          {sm.remaining > 0 && sm.checkedIn > 0 && <div className="flex gap-3 py-2.5"><span className="tdot" style={{ background: '#E2D8C3' }} /><div><b className="text-sm text-ink-600">بانتظار {sm.remaining}</b><div className="text-[12.5px] text-ink-500">يمكن مسح نفس الرمز مرة أخرى عند وصولهم</div></div></div>}
          <div className="mt-2 bg-ivory rounded-xl p-3 text-[12.5px] text-ink-600 flex gap-2"><Undo2 size={16} color="var(--gt)" />التصحيح يضيف قيداً عكسياً ولا يمسح الأصل</div>
        </Card>
        <Card title="سجل الرمز والملاحظات">
          {events.map((e) => <div key={e.id} className="kv"><span>{EVT[e.type] ?? e.type}</span><b className="text-[13px] font-medium">{name(e.actorId)} · {fmtDateTime(e.at)}</b></div>)}
          {g.internalRef && <div className="kv"><span>مرجع داخلي</span><b className="text-[13px] font-medium">{g.internalRef}</b></div>}
          {g.notes && <div className="mt-3 rounded-xl p-3 text-[13px] leading-6 text-ink-600 bg-[#FFFBF2] border border-[#F0E2C2]"><b className="text-gold-text">ملاحظة:</b> {g.notes}</div>}
        </Card>
      </div>
    </>
  );
}
