import Link from 'next/link';
import { FileText, Users, SquareCheckBig, Clock, ScanLine, AlertTriangle, Undo2, Send, ChevronLeft, Heart } from 'lucide-react';
import { requirePermission, getLocale } from '@/lib/session';
import { StartHere, type Step } from './start-here';
import { Countdown } from '@/components/landing/countdown';
import { weddingPhase, weddingStart } from '@/lib/when';
import { themeOf } from '@/lib/theme';
import { time12 } from '@/lib/invite';
import { db } from '@/lib/store';
import { byCategory, byEmployee, dashboardStats, timeline, scanStats, summaries } from '@/lib/derive';
import { t } from '@/lib/i18n';
import { fmtFullDate, fmtTime } from '@/lib/format';
import { Avatar, Bars, Card, Donut, Progress, Badge } from '@/components/ui';
import { AutoRefresh } from './auto-refresh';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'لوحة التحكم' };

const FEED_TONE: Record<string, string> = { checkin: '#1F7A4D', qr: 'var(--g)', attendance: '#A86B00', roles: '#2A3A66', staff: '#6F84A8', guests: '#B9A27A', settings: '#6E7487', auth: '#9AA0B4' };
const ACTION_AR: Record<string, string> = {
  'checkin.confirm': 'دخول عبر QR', 'checkin.manual': 'دخول يدوي', 'checkin.override': 'تجاوز', 'checkin.undo': 'تراجع عن دخول', 'attendance.correct': 'تصحيح حضور',
  'qr.generated': 'توليد رمز', 'qr.regenerated': 'تجديد رمز', 'qr.revoked': 'إلغاء رمز', 'qr.scan_rejected': 'مسح مرفوض', 'qr.downloaded': 'تنزيل رمز',
  'guest.created': 'ضيف جديد', 'guest.updated': 'تعديل ضيف', 'guest.archived': 'أرشفة ضيف', 'guests.imported': 'استيراد ضيوف', 'roles.update': 'تعديل صلاحيات',
  'staff.suspend': 'إيقاف حساب', 'staff.create': 'موظف جديد', 'settings.update': 'تعديل الإعدادات', 'auth.login': 'تسجيل دخول', 'auth.logout': 'تسجيل خروج',
  'invite.sent': 'إرسال دعوة', 'reminder.sent': 'إرسال تذكير', 'backup.downloaded': 'نسخة احتياطية', 'backup.restored': 'استرجاع نسخة', 'settings.card_image': 'صورة البطاقة', 'settings.theme': 'تغيير الألوان', 'settings.landing': 'تعديل صفحة العرس', 'thanks.sent': 'رسالة شكر', 'invite.unmarked': 'إلغاء علامة دعوة', 'reminder.unmarked': 'إلغاء علامة تذكير', 'thanks.unmarked': 'إلغاء علامة شكر', 'auth.owner_setup': 'إعداد الحساب', 'staff.password_reset': 'كلمة مرور جديدة',
};

export default async function DashboardPage() {
  const s = await requirePermission('reports.view', 'attendance.view', 'guests.view');
  const locale = await getLocale();
  const st = db();
  const k = dashboardStats();
  const tl = timeline(15);
  const cats = byCategory();
  const emp = byEmployee().slice(0, 4);
  const scans = scanStats();
  const isFull = s.permissions.has('reports.view') && s.permissions.has('guests.view');
  const guestName = (id: string) => st.guests.find((g) => g.id === id)?.fullName ?? '';
  const userName = (id: string) => st.users.find((u) => u.id === id)?.fullName.split(' ')[0] ?? '';
  // live feed: recent check-ins + audit events
  const feed = [
    ...st.tx.slice(-8).map((x) => ({ at: x.at, tone: x.kind === 'reversal' ? '#A86B00' : x.method === 'override' ? '#B23A3A' : '#1F7A4D', title: guestName(x.guestId), desc: x.kind === 'reversal' ? `قيد عكسي ${x.count}` : `دخل ${x.count} · ${x.method === 'qr' ? 'QR' : x.method === 'manual' ? 'يدوي' : 'تجاوز'}`, who: userName(x.employeeId) })),
    ...st.activity.filter((a) => !a.module.startsWith('checkin') && a.module !== 'auth').slice(0, 8).map((a) => ({ at: a.at, tone: FEED_TONE[a.module] ?? '#9AA0B4', title: ACTION_AR[a.action] ?? a.action, desc: String((a.meta as Record<string, unknown>).code ?? (a.meta as Record<string, unknown>).reason ?? ''), who: userName(a.actorId) })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const peak = tl.reduce((a, b) => (b.value > a.value ? b : a), tl[0] ?? { label: '—', value: 0 });
  const online = st.users.filter((u) => u.online && u.status === 'active').length;

  const stats = [
    { icon: FileText, l: t(locale, 'invitations'), v: k.invitations, s: t(locale, 'perInvitation') },
    { icon: Users, l: t(locale, 'allowed'), v: k.allowed, s: t(locale, 'sumAllowed') },
    { icon: SquareCheckBig, l: t(locale, 'checkedIn'), v: k.checked, s: <><span className="text-[#6FD69F]">▲ {k.last15}</span> {t(locale, 'inLast15')}</>, hi: true },
    { icon: Clock, l: t(locale, 'remaining'), v: k.remaining, s: `${k.noArrival} ${t(locale, 'notArrived')}` },
  ];

  // «ابدأ من هون» for whoever can change settings (the owner)
  const showStart = s.permissions.has('settings.edit') && !st.settings.onboardingHidden;
  const did = (action: string) => st.activity.some((a) => a.action === action);
  const live = st.guests.filter((g) => !g.archivedAt);
  const ready = live.filter((g) => st.qr.some((q) => q.guestId === g.id && q.status === 'active'));
  const invited = ready.filter((g) => g.invitedAt).length;
  const steps: Step[] = [
    { key: 'details', title: 'تاريخ العرس والقاعة', desc: 'الأسماء والتاريخ والوقت والقاعة، تظهر على كل البطاقات.', href: '/settings', cta: 'الإعدادات', done: did('settings.update') && !!st.settings.venueName },
    { key: 'look', title: 'الألوان وصورة البطاقة', desc: 'اختر ألوان العرس وتصميم البطاقة، وارفع صورة أو شعار.', href: '/settings', cta: 'اختيار', done: did('settings.theme') || st.settings.cardImageVer > 0, optional: true },
    { key: 'landing', title: 'صفحة العرس', desc: 'صفحة عامة جميلة: ترحيب، عدّ تنازلي، برنامج الحفل وصوركم.', href: '/settings?tab=landing', cta: 'تجهيز', done: did('settings.landing'), optional: true },
    { key: 'staff', title: 'حسابات موظفات الاستقبال', desc: 'حساب لكل موظفة بكلمة مرور، يرون الماسح فقط.', href: '/staff/new', cta: 'إضافة موظفة', done: st.users.length > 1 },
    { key: 'guests', title: 'إضافة الضيوف', desc: 'إضافة سريعة سطر سطر، أو استيراد ملف Excel.', href: '/guests', cta: 'الضيوف', done: live.length > 0, progress: live.length ? `${live.length} دعوة` : undefined },
    { key: 'invite', title: 'إرسال الدعوات على واتساب', desc: 'كل ضيف يصله رابط بطاقته مع رمز الدخول.', href: '/invitations', cta: 'إرسال', done: ready.length > 0 && invited === ready.length, progress: ready.length ? `${invited} من ${ready.length}` : undefined },
    { key: 'rehearsal', title: 'بروفة الاستقبال', desc: 'ثبّتوا الماسح على موبايلات الموظفات وجرّبوا مسح بطاقة تجريبية بالصالة.', href: '/check-in', cta: 'الماسح', done: st.settings.rehearsalDone },
    { key: 'daybefore', title: 'قبل العرس بيوم', desc: 'أرسل التذكير، نزّل نسخة احتياطية، واطبع قائمة الباب.', href: '/invitations?mode=reminder', cta: 'التذكير', done: live.some((g) => g.remindedAt) && did('backup.downloaded') },
  ];

  // the dashboard changes with the moment: preparation → the wedding day → after
  const start = weddingStart(st.settings);
  const lastScan = st.tx.length ? Math.max(...st.tx.map((x) => Date.parse(x.at))) : null;
  const phase = weddingPhase(start, lastScan);
  const theme = themeOf(st.settings.theme);
  const reminded = live.filter((g) => g.remindedAt).length;
  const attendedInv = live.filter((g) => (summaries().get(g.id)?.checkedIn ?? 0) > 0);
  const thanked = attendedInv.filter((g) => g.thankedAt).length;
  const nextStep = steps.find((x) => !x.done);
  const first = s.user.fullName.split(' ')[0];

  if (phase === 'before') return (
    <>
      {showStart && <StartHere steps={steps} />}
      <section className="card-dark rounded-[22px] px-5 sm:px-6 py-6 flex flex-col gap-5">
        <div className="flex flex-col xl:flex-row xl:items-center gap-5">
          <div className="flex-1">
            <div className="text-[12.5px] text-gold tracking-wide">أهلاً {first}</div>
            <h1 className="disp text-[30px] leading-tight mt-1">باقي على العرس</h1>
            <div className="text-[13px] text-[#AEB3C3] mt-1">{fmtFullDate(st.settings.date)} · {time12(st.settings.time)}{st.settings.venueName ? ` · ${st.settings.venueName}` : ''}</div>
          </div>
          <Countdown target={start} accent={theme.g} light={false} />
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            { l: 'الدعوات', v: live.length, sub: `${k.allowed} شخصاً مدعوّاً`, icon: FileText, href: '/guests' },
            { l: 'جاهزة للإرسال', v: ready.length - invited, sub: 'لم تُرسل بعد', icon: Send, href: '/invitations', hi: ready.length - invited > 0 },
            { l: 'أُرسلت', v: invited, sub: `من ${ready.length} بطاقة`, icon: SquareCheckBig, href: '/invitations' },
            { l: 'التذكير', v: reminded, sub: 'قبل العرس بيوم', icon: Clock, href: '/invitations?mode=reminder' },
          ].map((x) => (
            <Link key={x.l} href={x.href} className="rounded-2xl px-4 py-3.5" style={{ background: '#FFFFFF08', border: `1px solid ${x.hi ? 'rgb(var(--c-g) / 0.45)' : '#FFFFFF14'}` }}>
              <div className="flex items-center gap-2 text-[12.5px] text-[#C9CCD6]"><x.icon size={17} color="var(--g)" />{x.l}</div>
              <div className="num text-[30px] font-bold mt-1.5" style={{ color: x.hi ? '#F2E3BF' : '#FBF8F1' }}>{x.v}</div>
              <div className="text-xs text-[#9AA0B4] mt-0.5">{x.sub}</div>
            </Link>
          ))}
        </div>
        <div>
          <div className="flex justify-between text-[12.5px] text-[#D8D2C2] mb-1.5"><span>الدعوات المُرسلة</span><b className="num text-[#F2E3BF]">{invited} / {ready.length}</b></div>
          <Progress value={ready.length ? (invited / ready.length) * 100 : 0} h={9} track="#FFFFFF14" color="linear-gradient(90deg,rgb(var(--c-g)),rgb(var(--c-g2)))" />
        </div>
        {nextStep && <Link href={nextStep.href} className="self-start btn btn-gold"><ChevronLeft size={17} className="ltr:rotate-180" />الخطوة الجاية: {nextStep.title}</Link>}
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="الضيوف حسب الفئة" sub="عدد الأشخاص المدعوين">
          <div className="flex flex-col gap-2.5">
            {cats.filter((c) => c.allowed > 0).map((c) => (
              <div key={c.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[13px]"><span className="flex items-center gap-2"><i className="w-[9px] h-[9px] rounded-[3px]" style={{ background: c.color }} />{c.nameAr}</span><b className="num">{c.allowed}</b></div>
                <Progress value={k.allowed ? (c.allowed / k.allowed) * 100 : 0} h={7} color={c.color} />
              </div>
            ))}
            {!cats.some((c) => c.allowed > 0) && <p className="hint">أضف ضيوفاً لتظهر الأرقام هنا.</p>}
          </div>
        </Card>
        <Card title={t(locale, 'activity')} action={s.permissions.has('activity.view') ? <Link href="/activity-log" className="text-[12.5px] text-gold-text font-semibold">{t(locale, 'fullLog')}</Link> : undefined}>
          {feed.length === 0 && <p className="hint">لا يوجد نشاط بعد</p>}
          {feed.map((f, i) => (
            <div key={i} className="flex gap-3 py-1.5">
              <span className="tdot" style={{ background: f.tone }} />
              <div className="flex-1 min-w-0"><div className="text-[13.5px] truncate"><b>{f.title}</b> <span className="text-ink-600">· {f.desc}</span></div><div className="text-xs text-ink-500">{f.who}</div></div>
              <span className="num text-xs text-ink-500 whitespace-nowrap">{fmtTime(f.at, locale)}</span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );

  return (
    <>
      {phase === 'live' && <AutoRefresh seconds={20} />}
      {showStart && phase === 'live' && <StartHere steps={steps} />}
      {phase === 'after' && (
        <section className="card-dark rounded-[22px] px-5 sm:px-6 py-6 flex flex-col gap-5">
          <div>
            <div className="text-[12.5px] text-gold tracking-wide">مبروك {first} 🤍</div>
            <h1 className="disp text-[30px] leading-tight mt-1">انتهى الحفل</h1>
            <div className="text-[13px] text-[#AEB3C3] mt-1">حضر {k.checked} من {k.allowed} مدعوّاً ({k.pct.toFixed(0)}%)</div>
          </div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[['حضروا', k.checked, `من ${k.allowed}`], ['دعوات كاملة', k.complete, 'حضرت بالكامل'], ['حضور جزئي', k.partial, 'حضر بعضهم'], ['لم يحضروا', k.noArrival, 'دعوة']].map(([l, v, sub]) => (
              <div key={String(l)} className="rounded-2xl px-4 py-3.5" style={{ background: '#FFFFFF08', border: '1px solid #FFFFFF14' }}>
                <div className="text-[12.5px] text-[#C9CCD6]">{l}</div><div className="num text-[30px] font-bold mt-1 text-ivory">{v}</div><div className="text-xs text-[#9AA0B4]">{sub}</div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/invitations?mode=thanks" className="btn btn-gold"><Heart size={17} />رسالة الشكر للحاضرين</Link>
            <span className="text-[13px] text-[#C9CCD6] num">{thanked} / {attendedInv.length} شُكروا</span>
            <Link href="/reports" className="btn btn-sm btn-ghost !text-ivory">التقرير الكامل</Link>
          </div>
        </section>
      )}
      {phase === 'live' && <section className="card-dark rounded-[22px] px-6 py-5 flex flex-col xl:flex-row gap-6 xl:items-center">
        <div className="xl:w-[330px] flex-none">
          <div className="text-[12.5px] text-gold tracking-wide">{t(locale, 'goodEvening')} {s.user.fullName.split(' ')[0]}</div>
          <h1 className="disp text-[30px] leading-tight mt-1">{t(locale, 'eventLive')}</h1>
          <div className="text-[13px] text-[#AEB3C3] mt-1">{st.settings.venueName ? `${st.settings.venueName} · ` : ''}{online} {locale === 'ar' ? 'موظفين متصلين' : 'staff online'}</div>
          <div className="mt-3.5">
            <div className="flex justify-between text-[12.5px] text-[#D8D2C2] mb-1.5"><span>{t(locale, 'attendance')}</span><b className="num text-[#F2E3BF]">{k.pct.toFixed(1)}%</b></div>
            <Progress value={k.pct} h={9} track="#FFFFFF14" color="linear-gradient(90deg,#B8955A,#E6D3A6)" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 xl:grid-cols-4 gap-3">
          {stats.map((x) => (
            <div key={x.l} className="rounded-2xl px-4 py-3.5" style={{ background: '#FFFFFF08', border: `1px solid ${x.hi ? 'rgb(var(--c-g) / 0.40)' : '#FFFFFF14'}` }}>
              <div className="flex items-center gap-2 text-[12.5px] text-[#C9CCD6]"><x.icon size={17} color="var(--g)" />{x.l}</div>
              <div className="num text-[32px] font-bold mt-2" style={{ color: x.hi ? '#F2E3BF' : '#FBF8F1' }}>{x.v}</div>
              <div className="text-xs text-[#9AA0B4] mt-1">{x.s}</div>
            </div>
          ))}
        </div>
      </section>}

      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr_1fr]">
        <Card title={t(locale, 'arrivals')} sub={`${locale === 'ar' ? 'أشخاص كل 15 دقيقة · الذروة' : 'Guests per 15 min · peak'} ${peak.label}`} action={<Link href="/reports" className="text-[12.5px] text-gold-text font-semibold">{locale === 'ar' ? 'التقرير الكامل' : 'Full report'}</Link>}>
          {tl.length ? <Bars data={tl.map((x) => ({ label: x.label, value: x.value }))} height={160} /> : <p className="hint">لا توجد دخولات بعد</p>}
        </Card>
        <Card title={t(locale, 'progress')} sub={t(locale, 'live')}>
          <div className="flex items-center gap-4">
            <Donut pct={k.pct} size={136} label={`${Math.round(k.pct)}%`} sub={`${k.checked} / ${k.allowed}`} />
            <div className="flex-1 flex flex-col gap-2.5 text-[13px]">
              {[['حضروا', k.checked, '#1F7A4D'], ['متبقّون', k.remaining, '#E9E1CF'], ['دعوات مكتملة', k.complete, 'var(--n900)'], ['حضور جزئي', k.partial, '#A86B00']].map(([l, v, c]) => (
                <div key={String(l)} className="flex items-center gap-2"><i className="w-2.5 h-2.5 rounded-[3px]" style={{ background: String(c) }} />{l}<b className="num ms-auto">{v}</b></div>
              ))}
            </div>
          </div>
        </Card>
        <Card title={t(locale, 'qrStatus')} sub={`${k.invitations} ${locale === 'ar' ? 'دعوة' : 'invitations'}`}>
          <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-3.5">
            {([['active', '#2A3A66'], ['partial', '#A86B00'], ['used', '#1F7A4D'], ['revoked', '#B23A3A'], ['none', '#CFC6B2']] as const).map(([key, c]) => (
              <div key={key} style={{ width: `${(k.qrCounts[key] / Math.max(1, k.invitations)) * 100}%`, background: c }} />
            ))}
          </div>
          {([['فعّال · لم يُستخدم', 'active', '#2A3A66'], ['مستخدم جزئياً', 'partial', '#A86B00'], ['مستخدم بالكامل', 'used', '#1F7A4D'], ['ملغى', 'revoked', '#B23A3A'], ['غير مولَّد', 'none', '#CFC6B2']] as const).map(([l, key, c]) => (
            <div key={key} className="kv"><span className="flex items-center gap-2"><i className="w-[9px] h-[9px] rounded-full" style={{ background: c }} />{l}</span><b className="num">{k.qrCounts[key]}</b></div>
          ))}
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_0.9fr_1.25fr]">
        {isFull ? (
          <Card title={t(locale, 'byCategory')} sub="حضر / مسموح">
            <div className="flex flex-col gap-2.5">
              {cats.map((c) => (
                <div key={c.id} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[13px]"><span className="flex items-center gap-2"><i className="w-[9px] h-[9px] rounded-[3px]" style={{ background: c.color }} />{locale === 'ar' ? c.nameAr : c.nameEn}</span><span className="num text-ink-600"><b className="text-ink-900">{c.checked}</b> / {c.allowed}</span></div>
                  <Progress value={c.allowed ? (c.checked / c.allowed) * 100 : 0} h={7} color={c.color} />
                </div>
              ))}
            </div>
          </Card>
        ) : (
          <Card title="مسح اليوم">
            <div className="grid grid-cols-2 gap-2.5">
              {[['مسح ناجح', scans.success, 'b-ok', ScanLine], ['مسح مكرر', scans.duplicate, 'b-wa', AlertTriangle], ['غير صالح', scans.invalid, 'b-er', AlertTriangle], ['تصحيحات', st.tx.filter((x) => x.kind === 'reversal').length, 'b-gd', Undo2]].map(([l, v, cls, Icon]) => {
                const I = Icon as typeof ScanLine;
                return <div key={String(l)} className={`rounded-2xl p-3 ${cls}`}><I size={16} /><b className="num block text-2xl mt-1">{String(v)}</b><span className="text-xs">{String(l)}</span></div>;
              })}
            </div>
          </Card>
        )}
        <Card title={t(locale, 'staff')} action={<Badge tone="ok">{online} {t(locale, 'online')}</Badge>}>
          {emp.map((e) => (
            <div key={e.user.id} className="flex items-center gap-3 py-1.5">
              <Avatar name={e.user.fullName} id={e.user.id} size={34} />
              <div className="flex-1 min-w-0"><div className="text-[13.5px] font-semibold truncate">{e.user.fullName}</div><div className="text-xs text-ink-500">{e.user.entrance}</div></div>
              <b className="num text-base">{e.count}</b>
            </div>
          ))}
          <div className="flex gap-1.5 mt-2 text-xs flex-wrap"><Badge tone="in" dot={false}>QR {k.byMethod.qr}</Badge><Badge tone="mu" dot={false}>يدوي {k.byMethod.manual}</Badge><Badge tone="wa" dot={false}>استثناء {k.byMethod.override}</Badge></div>
        </Card>
        <Card title={t(locale, 'activity')} action={s.permissions.has('activity.view') ? <Link href="/activity-log" className="text-[12.5px] text-gold-text font-semibold">{t(locale, 'fullLog')}</Link> : undefined}>
          {feed.map((f, i) => (
            <div key={i} className="flex gap-3 py-1.5">
              <span className="tdot" style={{ background: f.tone }} />
              <div className="flex-1 min-w-0"><div className="text-[13.5px] truncate"><b>{f.title}</b> <span className="text-ink-600">· {f.desc}</span></div><div className="text-xs text-ink-500">{f.who}</div></div>
              <span className="num text-xs text-ink-500 whitespace-nowrap">{fmtTime(f.at, locale)}</span>
            </div>
          ))}
        </Card>
      </div>
    </>
  );
}
