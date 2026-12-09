import Link from 'next/link';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { PageHead } from '@/components/ui';
import { SettingsForm } from './settings-form';
import { BackupPanel } from './backup-panel';
import { LandingForm } from './landing-form';
import { fmtDateTime } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الإعدادات' };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await requirePermission('settings.view');
  const { tab = 'wedding' } = await searchParams;
  const st = db();
  const recent = st.activity.filter((a) => a.action === 'settings.update').slice(0, 4).map((a) => ({ who: st.users.find((u) => u.id === a.actorId)?.fullName ?? '', at: a.at, keys: Object.keys(a.meta).join('، ') }));
  return (
    <>
      <PageHead crumbs={['النظام', 'الإعدادات']} title={tab === 'backup' && s.isOwner ? 'النسخ الاحتياطي' : tab === 'landing' ? 'صفحة العرس' : tab === 'checkin' ? 'إعدادات الرموز والاستقبال' : 'إعدادات الحفل'} desc="كل تغيير يحتاج صلاحية settings.edit ويُسجَّل مع القيمة السابقة" />
      <div className="tabs">{[['wedding', 'الحفل'], ['landing', 'صفحة العرس'], ['checkin', 'الاستقبال والرموز'], ...(s.isOwner ? [['backup', 'النسخ الاحتياطي']] : [])].map(([k, l]) => <Link key={k} href={`/settings?tab=${k}`} className={tab === k ? 'on' : ''}>{l}</Link>)}</div>
      {tab === 'landing'
        ? <LandingForm l={st.settings.landing} canEdit={s.permissions.has('settings.edit')} venueName={st.settings.venueName} />
        : tab === 'backup' && s.isOwner
        ? <BackupPanel last={(() => { const a = st.activity.find((x) => x.action === 'backup.downloaded'); return a ? fmtDateTime(a.at) : null; })()}
            counts={{ guests: st.guests.length, tx: st.tx.length, staff: st.users.length }} />
        : <SettingsForm tab={tab === 'checkin' ? 'checkin' : 'wedding'} settings={st.settings} canEdit={s.permissions.has('settings.edit')} recent={recent} />}
    </>
  );
}
