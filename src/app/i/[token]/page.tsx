import type { Metadata } from 'next';
import { headers } from 'next/headers';
import QRCode from 'qrcode';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { db, loadStore } from '@/lib/store';
import { hashToken, qrPayload } from '@/lib/tokens';
import { fmtFullDate } from '@/lib/format';
import { cardImageUrl, personsAr, time12, type CardData } from '@/lib/invite';
import { Crest, DividerOrn, Sprig } from '@/components/ui';
import { themeOf } from '@/lib/theme';
import { SaveCard } from './save-card';
import { WeddingPage } from '@/components/landing/wedding-page';

export const dynamic = 'force-dynamic';

/** Link preview on WhatsApp: title, the guest's name and the preview image drawn from Settings. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  await loadStore();
  const st = db();
  const s = st.settings;
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const base = `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  const q = /^[A-Za-z0-9_-]{20,64}$/.test(token) ? st.qr.find((x) => x.tokenHash === hashToken(token) && x.status === 'active') : undefined;
  const g = q ? st.guests.find((x) => x.id === q.guestId && !x.archivedAt) : undefined;
  const title = `دعوة حفل زفاف ${s.groomName.split(' ')[0]} و${s.brideName.split(' ')[0]}`;
  const description = g
    ? `${g.fullName} · الدعوة لـ ${personsAr(g.allowed)} · ${fmtFullDate(s.date)}. افتح الرابط لبطاقة الدخول.`
    : 'هذه الدعوة لم تعد صالحة.';
  const image = s.ogImageVer ? `${base}/api/og-image?v=${s.ogImageVer}` : undefined;
  return {
    title: { absolute: title }, description, referrer: 'no-referrer', metadataBase: new URL(base),
    openGraph: { type: 'website', locale: 'ar_SY', title, description, siteName: title, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: title }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  };
}

/** Public invitation page: the link sent on WhatsApp. Shows the guest's QR; no login. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await loadStore();
  const st = db();
  const valid = /^[A-Za-z0-9_-]{20,64}$/.test(token);
  const q = valid ? st.qr.find((x) => x.tokenHash === hashToken(token)) : undefined;
  const g = q ? st.guests.find((x) => x.id === q.guestId && !x.archivedAt) : undefined;
  const s = st.settings;

  if (!q || !g || q.status !== 'active') {
    return (
      <main className="min-h-screen card-dark flex items-center justify-center p-6 text-ivory text-center">
        <div className="flex flex-col items-center gap-4 max-w-[420px]">
          <Crest size={96} text={s.monogram} />
          <h1 className="disp text-[30px]">هذه الدعوة غير صالحة</h1>
          <p className="text-[#C9CCD6] leading-8">قد تكون أُلغيت أو استُبدلت ببطاقة جديدة. تواصل مع أهل العرس للحصول على البطاقة الصحيحة.</p>
        </div>
      </main>
    );
  }

  const payload = qrPayload(token);
  const svg = await QRCode.toString(payload, { type: 'svg', errorCorrectionLevel: 'Q', margin: 1, color: { dark: '#141B2D', light: '#FFFFFF' } });
  const data: CardData = {
    monogram: s.monogram, groom: s.groomName.split(' ')[0], bride: s.brideName.split(' ')[0],
    date: fmtFullDate(s.date), time: time12(s.time), venue: s.venueName, note: s.cardNote,
    guestName: g.fullName, allowed: g.allowed, code: g.code, payload,
    image: cardImageUrl(s.cardImageVer), imageShape: s.cardImageShape, theme: s.theme, design: s.cardDesign,
  };
  // with the wedding page on, the link opens the full page, personal: greeting, their ticket, the venue
  if (s.landing.enabled) return <WeddingPage s={s} guest={{ name: g.fullName, allowed: g.allowed, code: g.code, qrSvg: svg, card: data }} />;

  const t = themeOf(s.theme);
  const design = s.cardDesign;
  return (
    <main className={`min-h-screen flex justify-center px-4 py-8 relative overflow-hidden ${design === 'classic' ? 'dmk' : ''}`}
      style={{ backgroundColor: t.card.bg2, backgroundImage: design === 'classic' ? undefined : `linear-gradient(${t.card.bg1}, ${t.card.bg2})`, color: t.card.title }}>
      {design === 'floral' && <>
        <Sprig width={120} color={t.card.accent} opacity={0.8} className="absolute top-2 end-1" />
        <Sprig width={120} color={t.card.accent} opacity={0.8} className="absolute bottom-2 start-1 rotate-180" />
      </>}
      <div className="w-full max-w-[440px] flex flex-col items-center gap-4 text-center relative">
        {data.image
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={data.image} alt="" className={data.imageShape === 'circle' ? 'w-[104px] h-[104px] rounded-full object-cover border-[3px] border-gold' : 'max-w-[150px] max-h-[130px] object-contain'} />
          : <Crest size={96} text={s.monogram} dark={!t.card.light} />}
        <div className="text-[13px] tracking-[0.2em] text-gold">دعوة حفل زفاف</div>
        <h1 className="disp text-[46px] leading-tight">{data.groom} <span className="font-crest text-gold font-normal">&amp;</span> {data.bride}</h1>
        <DividerOrn width={180} />
        <div className="flex flex-col gap-1.5 text-[15px]" style={{ color: t.card.text }}>
          <span className="flex items-center justify-center gap-2"><CalendarDays size={17} color="var(--g)" />{data.date}</span>
          <span className="flex items-center justify-center gap-2"><Clock size={17} color="var(--g)" />{data.time}</span>
          {data.venue && <span className="flex items-center justify-center gap-2"><MapPin size={17} color="var(--g)" />{data.venue}{s.venueAddress ? ` · ${s.venueAddress}` : ''}</span>}
        </div>
        <section className="w-full bg-white text-[#141B2D] rounded-[28px] shadow-[0_12px_30px_-18px_rgba(0,0,0,0.35)] p-6 mt-2 flex flex-col items-center gap-2 border-[3px] border-gold/60">
          <div className="w-[260px] h-[260px] [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <b className="text-[22px] mt-1">{g.fullName}</b>
          <span className="text-gold-text font-semibold">الدعوة لـ {personsAr(g.allowed)}</span>
          <span className="font-mono text-xs text-ink-500" dir="ltr">{g.code}</span>
        </section>
        {s.cardNote && <div className="text-gold font-semibold text-[17px]">{s.cardNote}</div>}
        <p className="text-[13.5px]" style={{ color: t.card.sub }}>يرجى إبراز هذا الرمز عند الدخول. البطاقة شخصية، لا تشاركها.</p>
        <SaveCard data={data} />
      </div>
    </main>
  );
}
