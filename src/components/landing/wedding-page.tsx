import Link from 'next/link';
import { CalendarDays, CalendarPlus, Clock, Heart, MapPin, Navigation, Sparkles, Ticket } from 'lucide-react';
import type { Settings } from '@/lib/types';
import { fmtFullDate } from '@/lib/format';
import { cardImageUrl, personsAr, time12, type CardData } from '@/lib/invite';
import { themeOf } from '@/lib/theme';
import { weddingStart } from '@/lib/when';
import { Crest, DividerOrn, Sprig } from '@/components/ui';
import { Countdown } from './countdown';
import { Envelope } from './envelope';
import { MusicButton } from './music';
import { RevealAll } from './reveal';
import { Gallery } from './gallery';
import { SaveCard } from '@/app/i/[token]/save-card';

/** The guest arriving from their personal WhatsApp link: their name, their ticket, and the venue. */
export type PersonalGuest = { name: string; allowed: number; code: string; qrSvg: string; card: CardData };

/** Lines "time | text" (or "time - text") → timeline rows. */
function scheduleRows(text: string) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = /^(.+?)\s*[|–-]\s*(.+)$/.exec(l);
    return m ? { time: m[1], what: m[2] } : { time: '', what: l };
  });
}

/** The wedding page: public at «/», and personal (greeting + ticket + venue) at «/i/<token>». */
export function WeddingPage({ s, guest }: { s: Settings; guest?: PersonalGuest }) {
  const L = s.landing;
  const t = themeOf(s.theme);
  const c = t.card;
  const groom = s.groomName.split(' ')[0];
  const bride = s.brideName.split(' ')[0];
  const hero = L.heroVer ? `/api/landing-photo/hero?v=${L.heroVer}` : null;
  const logo = cardImageUrl(s.cardImageVer);
  const target = weddingStart(s);
  const rows = scheduleRows(L.schedule);
  const notes = L.notes.split('\n').map((x) => x.trim()).filter(Boolean);
  const showVenue = (L.showVenue || !!guest) && !!s.venueName; // invited guests always see where to go
  const darkBg = { backgroundColor: c.bg2, backgroundImage: s.cardDesign === 'classic' ? undefined : `linear-gradient(${c.bg1}, ${c.bg2})`, color: c.title };
  const shimmer = { ['--sh-a' as string]: c.title, ['--sh-b' as string]: c.accent };
  const section = 'px-5 py-14 sm:py-20';
  const H2 = ({ children }: { children: React.ReactNode }) => (
    <div className="flex flex-col items-center gap-2 mb-8"><h2 className="disp text-[32px] sm:text-[38px] text-center">{children}</h2><DividerOrn width={150} color={c.accent} /></div>
  );
  const Names = ({ size }: { size: string }) => (
    <span className={`disp ${size} leading-[1.15] inline-block`}><span className="shimmer" style={shimmer}>{groom}</span> <span className="font-crest font-normal" style={{ color: c.accent }}>&amp;</span> <span className="shimmer" style={shimmer}>{bride}</span></span>
  );

  return (
    <main className="min-h-screen bg-ivory text-ink-900">
      <RevealAll />
      {L.envelope && <Envelope monogram={s.monogram} to={guest?.name} bg={`linear-gradient(${c.bg1}, ${c.bg2})`} paper="#F6EEDD" accent={c.accent} text={c.text} auto={L.musicAuto} />}
      {L.musicVer > 0 && <MusicButton src={`/api/landing-music?v=${L.musicVer}`} auto={L.musicAuto} accent={c.accent} waitForEnvelope={L.envelope} />}

      {/* hero */}
      <section className={`relative overflow-hidden ${s.cardDesign === 'classic' ? 'dmk' : ''} ${section} !pt-16 min-h-[92vh] flex items-center justify-center`} style={darkBg}>
        {s.cardDesign === 'floral' && <>
          <Sprig width={220} color={c.accent} opacity={0.85} className="absolute top-4 end-2" />
          <Sprig width={220} color={c.accent} opacity={0.85} className="absolute bottom-4 start-2 rotate-180" />
        </>}
        {s.cardDesign !== 'minimal' && <div className="absolute inset-4 sm:inset-6 rounded-[28px] pointer-events-none" style={{ border: `1px solid ${c.frame}0.35)` }} />}
        <div className="relative w-full max-w-[720px] flex flex-col items-center text-center gap-5">
          {guest && <div className="rv text-[15px] px-4 py-1.5 rounded-full" style={{ border: `1px solid ${c.accent}66`, color: c.text }}>أهلاً <b style={{ color: c.title }}>{guest.name}</b> 🤍</div>}
          {hero
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={hero} alt={`${groom} و${bride}`} className="rv w-[220px] h-[280px] sm:w-[260px] sm:h-[330px] object-cover rounded-t-full rounded-b-[28px]" style={{ border: `3px solid ${c.accent}`, boxShadow: '0 24px 60px -30px rgba(0,0,0,0.6)' }} />
            : logo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={logo} alt="" className={`rv ${s.cardImageShape === 'circle' ? 'w-[130px] h-[130px] rounded-full object-cover' : 'max-w-[170px] max-h-[150px] object-contain'}`} style={s.cardImageShape === 'circle' ? { border: `3px solid ${c.accent}` } : undefined} />
              : <div className="rv"><Crest size={120} text={s.monogram} dark={!c.light} /></div>}
          <div className="rv text-[13px] tracking-[0.3em]" style={{ color: c.accent }}>دعوة حفل زفاف</div>
          <h1 className="rv"><Names size="text-[54px] sm:text-[84px]" /></h1>
          <div className="rv"><DividerOrn width={200} color={c.accent} /></div>
          {L.welcome && <p className="rv text-[17px] sm:text-[19px] leading-9 max-w-[520px]" style={{ color: c.text }}>{L.welcome}</p>}
          <div className="rv flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px]" style={{ color: c.text }}>
            <span className="flex items-center gap-2"><CalendarDays size={18} style={{ color: c.accent }} />{fmtFullDate(s.date)}</span>
            <span className="flex items-center gap-2"><Clock size={18} style={{ color: c.accent }} />{time12(s.time)}</span>
            {showVenue && <span className="flex items-center gap-2"><MapPin size={18} style={{ color: c.accent }} />{s.venueName}</span>}
          </div>
          {L.showCountdown && target > Date.now() - 6 * 3600_000 && <div className="rv mt-2"><Countdown target={target} accent={c.accent} light={c.light} /></div>}
          <div className="rv flex flex-wrap justify-center gap-2.5 mt-2">
            {guest && <a href="#ticket" className="btn btn-gold btn-lg"><Ticket size={18} />بطاقة دخولك</a>}
            <a href="/api/calendar" className={`btn btn-lg ${guest ? '' : 'btn-gold'}`} style={guest ? { border: `1px solid ${c.accent}`, color: c.title } : undefined}><CalendarPlus size={18} />أضف للتقويم</a>
            {showVenue && L.mapUrl && <a href={L.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-lg" style={{ border: `1px solid ${c.accent}`, color: c.title }}><Navigation size={18} />الموقع على الخريطة</a>}
          </div>
        </div>
      </section>

      {guest && (
        <section id="ticket" className={`${section} scroll-mt-4`}>
          <div className="rv max-w-[420px] mx-auto"><H2>بطاقة دخولك</H2>
            <div className="bg-white rounded-[28px] p-6 flex flex-col items-center gap-2 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.4)]" style={{ border: `2px solid ${c.accent}88` }}>
              <div className="w-[240px] h-[240px] [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: guest.qrSvg }} />
              <b className="text-[22px] mt-1">{guest.name}</b>
              <span className="font-semibold" style={{ color: t.gt }}>الدعوة لـ {personsAr(guest.allowed)}</span>
              <span className="font-mono text-xs text-ink-500" dir="ltr">{guest.code}</span>
              {s.cardNote && <span className="text-[14px] font-semibold mt-1" style={{ color: t.gt }}>{s.cardNote}</span>}
            </div>
            <p className="text-center text-[13.5px] text-ink-500 mt-4">أظهروا هذا الرمز عند الباب. البطاقة شخصية، لا تشاركوها.</p>
            <div className="mt-3"><SaveCard data={guest.card} /></div>
          </div>
        </section>
      )}

      {L.story && (
        <section className={`${section} ${guest ? 'bg-[#FFFDF8]' : ''}`}>
          <div className="rv max-w-[640px] mx-auto text-center"><H2>قصتنا</H2>
            {L.story.split('\n').filter((p) => p.trim()).map((p, i) => <p key={i} className="text-[17px] leading-9 text-ink-600 mb-4">{p}</p>)}
          </div>
        </section>
      )}

      {rows.length > 0 && (
        <section className={`${section} ${guest ? '' : 'bg-[#FFFDF8]'}`}>
          <div className="max-w-[560px] mx-auto"><div className="rv"><H2>برنامج الحفل</H2></div>
            <ol className="relative flex flex-col gap-6 ps-8">
              <span className="absolute top-2 bottom-2 start-[11px] w-px" style={{ background: `${c.accent}66` }} />
              {rows.map((r, i) => (
                <li key={i} className="rv relative" style={{ transitionDelay: `${i * 90}ms` }}>
                  <span className="absolute -start-8 top-1 w-[23px] h-[23px] rounded-full bg-white flex items-center justify-center" style={{ border: `2px solid ${c.accent}` }}><Sparkles size={11} style={{ color: c.accent }} /></span>
                  {r.time && <div className="num text-[14px] font-semibold" style={{ color: t.gt }}>{r.time}</div>}
                  <div className="text-[17px]">{r.what}</div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className={section}>
        <div className="rv max-w-[560px] mx-auto text-center"><H2>المكان</H2>
          {showVenue ? (
            <div className="card flex flex-col items-center gap-3 !py-8">
              <MapPin size={30} style={{ color: c.accent }} />
              <b className="text-[22px]">{s.venueName}</b>
              {s.venueAddress && <div className="text-ink-600">{s.venueAddress}</div>}
              <div className="text-ink-600 text-[14px]">{fmtFullDate(s.date)} · {time12(s.time)}</div>
              {L.mapUrl && <a href={L.mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-pri mt-2"><Navigation size={17} />افتح على Google Maps</a>}
            </div>
          ) : (
            <div className="card !py-8 text-[16px] leading-8 text-ink-600 flex flex-col items-center gap-3">
              <Heart size={26} style={{ color: c.accent }} />
              تفاصيل المكان موجودة في <b className="text-ink-900">بطاقة الدعوة الشخصية</b> اللي وصلتكم على واتساب.
            </div>
          )}
        </div>
      </section>

      {L.gallery.length > 0 && (
        <section className={`${section} bg-[#FFFDF8]`}>
          <div className="rv max-w-[900px] mx-auto"><H2>لحظاتنا</H2>
            <Gallery srcs={L.gallery.map((v) => `/api/landing-photo/g-${v}`)} />
          </div>
        </section>
      )}

      {notes.length > 0 && (
        <section className={section}>
          <div className="max-w-[560px] mx-auto"><div className="rv"><H2>ملاحظات للضيوف</H2></div>
            <ul className="flex flex-col gap-3">
              {notes.map((n, i) => <li key={i} className="rv card !py-4 flex items-center gap-3 text-[16px]" style={{ transitionDelay: `${i * 80}ms` }}><span className="w-2 h-2 rounded-full flex-none" style={{ background: c.accent }} />{n}</li>)}
            </ul>
          </div>
        </section>
      )}

      <section className={`${section} relative overflow-hidden text-center ${s.cardDesign === 'classic' ? 'dmk' : ''}`} style={darkBg}>
        <div className="rv flex flex-col items-center gap-4">
          <Crest size={84} text={s.monogram} dark={!c.light} />
          <Names size="text-[40px]" />
          {L.closing && <p className="text-[18px]" style={{ color: c.text }}>{L.closing}</p>}
          {s.cardNote && <p className="text-[15px] font-semibold" style={{ color: c.accent }}>{s.cardNote}</p>}
        </div>
        {!guest && <Link href="/login" className="absolute bottom-3 inset-x-0 mx-auto w-fit text-[11.5px] opacity-50 hover:opacity-90" style={{ color: c.sub }}>دخول فريق العرس</Link>}
      </section>
    </main>
  );
}
