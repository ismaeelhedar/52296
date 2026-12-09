import { redirect } from 'next/navigation';
import { CalendarDays, MapPin } from 'lucide-react';
import { getSession } from '@/lib/session';
import { firstAllowedPath } from '@/lib/permissions';
import { db, loadStore } from '@/lib/store';
import { fmtFullDate } from '@/lib/format';
import { Crest, DividerOrn, Sprig } from '@/components/ui';
import { LoginForm, SetupForm } from './login-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'تسجيل الدخول' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const s = await getSession();
  if (s) redirect(firstAllowedPath(s.permissions));
  const { next } = await searchParams;
  await loadStore();
  const st = db();
  // first run: the owner has no password yet → they create one
  const owner = st.users.find((u) => st.roles.find((r) => r.id === u.roleId)?.isOwner);
  const setup = owner && !st.auth[owner.id] ? { name: owner.fullName, username: owner.username } : null;
  return (
    <div className="min-h-screen flex bg-ivory">
      <section className="w-full lg:w-[640px] flex-none px-6 sm:px-16 lg:px-[90px] py-12 flex flex-col justify-center gap-6">
        <div className="flex items-center gap-3"><Crest size={44} dark={false} text={st.settings.monogram} /><span className="text-[13px] text-gold-text font-semibold tracking-wide">لوحة إدارة الضيوف</span></div>
        <div>
          <h1 className="disp text-[46px] leading-tight">{setup ? `أهلاً ${setup.name}` : 'أهلاً بعودتك'}</h1>
          <p className="text-ink-600 text-[15px] leading-7 mt-2">{setup ? 'أول تشغيل: اختر كلمة مرور لحساب المالك. ستستخدمها للدخول من أي جهاز.' : 'سجّل الدخول بحسابك الشخصي. ستظهر لك الصفحات والإجراءات المسموحة لدورك فقط.'}</p>
        </div>
        {setup ? <SetupForm username={setup.username} /> : <LoginForm next={next ?? ''} />}
      </section>
      <section className="hidden lg:flex flex-1 m-[18px] rounded-[30px] card-dark relative overflow-hidden flex-col items-center justify-center gap-5 text-ivory">
        <Sprig width={260} className="absolute top-10 start-10" />
        <Sprig width={260} className="absolute bottom-10 end-10 rotate-180" />
        <div className="absolute inset-[26px] border border-gold/25 rounded-[22px]" />
        <div className="absolute inset-[32px] border border-gold/10 rounded-[18px]" />
        <Crest size={150} text={st.settings.monogram} />
        <div className="text-sm tracking-[0.28em] text-gold">THE WEDDING OF</div>
        <div className="disp text-[64px] leading-none">{st.settings.groomName.split(' ')[0]} <span className="font-crest text-gold font-normal">&amp;</span> {st.settings.brideName.split(' ')[0]}</div>
        <DividerOrn width={200} />
        <div className="flex gap-6 text-[15px] text-[#D8D2C2]">
          <span className="flex items-center gap-2"><CalendarDays size={17} color="var(--g)" />{fmtFullDate(st.settings.date)}</span>
          {st.settings.venueName && <span className="flex items-center gap-2"><MapPin size={17} color="var(--g)" />{st.settings.venueName}</span>}
        </div>
      </section>
    </div>
  );
}
