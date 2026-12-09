import { Suspense } from 'react';
import { AppShell } from '@/components/shell';
import { requireSession, getLocale } from '@/lib/session';
import { navFor } from '@/lib/permissions';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { t } from '@/lib/i18n';
import { fmtFullDate } from '@/lib/format';
import { weddingPhase, weddingStart } from '@/lib/when';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await requireSession();
  const locale = await getLocale();
  const st = db();
  const sm = summaries();
  const counts = {
    guests: st.guests.filter((g) => !g.archivedAt).length,
    categories: st.categories.filter((c) => !c.archived).length,
    noQr: st.guests.filter((g) => !g.archivedAt && sm.get(g.id)?.display === 'none').length,
    staff: st.users.length,
  };
  const roleName = locale === 'ar' ? s.role.nameAr : s.role.nameEn;
  const start = weddingStart(st.settings);
  const phase = weddingPhase(start, st.tx.length ? Math.max(...st.tx.map((x) => Date.parse(x.at))) : null);
  const days = Math.max(0, Math.ceil((start - Date.now()) / 86_400_000));
  const phaseLabel = phase === 'before' ? (days > 1 ? `باقي ${days} يوم على العرس` : 'العرس قريب جداً') : phase === 'after' ? 'انتهى الحفل 🤍' : t(locale, 'eventLive');
  const phasePill = phase === 'before' ? 'تحضير' : phase === 'after' ? 'انتهى' : t(locale, 'live');
  return (
    <Suspense>
      <AppShell
        nav={navFor(s.permissions)}
        counts={counts}
        locale={locale}
        user={{ name: s.user.fullName, role: s.isOwner ? `${roleName} · ${locale === 'ar' ? 'وصول كامل' : 'full access'}` : roleName, initial: s.user.fullName.charAt(0) }}
        wedding={{ name: st.settings.weddingName, date: fmtFullDate(st.settings.date, locale), venue: `${st.settings.venueName}`, monogram: st.settings.monogram }}
        labels={{ search: t(locale, 'search'), live: phasePill, eventLive: phaseLabel, otherLang: t(locale, 'otherLang'), logout: t(locale, 'logout') }}
      >
        {children}
      </AppShell>
    </Suspense>
  );
}
