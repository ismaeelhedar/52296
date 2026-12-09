import Link from 'next/link';
import { Send, Settings2, Sparkles, Users } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { EmptyState, LinkBtn, PageHead } from '@/components/ui';
import { inviteEvent, siteBase } from '@/lib/invite-server';
import { InviteTable, type InviteRow, type Mode } from './invite-table';
import { LinkPreviewSync } from '@/components/link-preview-sync';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'إرسال الدعوات' };

export default async function InvitationsPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const s = await requirePermission('qr.download');
  const m = (await searchParams).mode;
  const mode: Mode = m === 'reminder' ? 'reminder' : m === 'thanks' ? 'thanks' : 'invite';
  const st = db();
  const sm = summaries();
  const set = st.settings;
  const rows: InviteRow[] = st.guests.filter((g) => !g.archivedAt).map((g) => {
    const q = sm.get(g.id)?.qr;
    const active = q && q.status === 'active' ? q : null;
    return {
      id: g.id, code: g.code, name: g.fullName, phone: g.phone, normalizedPhone: g.normalizedPhone, allowed: g.allowed,
      category: st.categories.find((c) => c.id === g.categoryId)?.nameAr ?? '',
      token: active?.demoPlainToken ?? null, hasQr: !!active, invitedAt: g.invitedAt ?? null, remindedAt: g.remindedAt ?? null, thankedAt: g.thankedAt ?? null, attended: sm.get(g.id)?.checkedIn ?? 0,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const event = inviteEvent(set);

  return (
    <>
      <PageHead crumbs={['الدعوات', mode === 'reminder' ? 'تذكير' : mode === 'thanks' ? 'شكر' : 'إرسال']} title={mode === 'reminder' ? 'رسالة التذكير' : mode === 'thanks' ? 'رسالة الشكر' : 'إرسال الدعوات'}
        desc={mode === 'thanks' ? 'رسالة شكر ودّية لكل من حضر فعلاً. تظهر هنا الدعوات التي دخل منها شخص على الأقل.' : mode === 'reminder' ? 'رسالة ودّية «نحنا بانتظاركم» قبل العرس، معها رابط البطاقة حتى تكون جاهزة على الباب.' : 'كل ضيف يصله رابط بطاقته على واتساب، أو صورة البطاقة نفسها. البطاقة فيها رمز QR الخاص به.'}
        actions={<>
          {s.permissions.has('settings.edit') && <Link className="btn btn-sec" href="/settings"><Settings2 size={18} />نص الرسالة والبطاقة</Link>}
          {s.permissions.has('qr.generate') && rows.some((r) => !r.hasQr) && <Link className="btn btn-gold" href="/qr-codes?filter=none"><Sparkles size={18} />توليد الرموز الناقصة</Link>}
        </>} />
      <div className="tabs">
        <Link href="/invitations" className={mode === 'invite' ? 'on' : ''}>الدعوة</Link>
        <Link href="/invitations?mode=reminder" className={mode === 'reminder' ? 'on' : ''}>التذكير قبل العرس</Link>
        <Link href="/invitations?mode=thanks" className={mode === 'thanks' ? 'on' : ''}>الشكر بعد العرس</Link>
      </div>
      <LinkPreviewSync stored={set.ogSig} inputs={{ monogram: event.monogram, groom: event.groom, bride: event.bride, date: event.date, time: event.time, venue: event.venue, image: event.image, imageShape: event.imageShape, theme: event.theme, design: event.design }} />
      {rows.length === 0 ? <section className="card !p-0"><EmptyState icon={<Send size={34} />} title="ما في ضيوف لسا" desc="ضيف ضيوفك أولاً، وكل ضيف بيصير جاهز للإرسال فوراً مع بطاقته."
        action={<LinkBtn href="/guests" variant="pri"><Users size={18} />إضافة الضيوف</LinkBtn>} /></section> :
      <InviteTable key={mode} rows={rows} event={event} base={await siteBase()} mode={mode} />}
    </>
  );
}
