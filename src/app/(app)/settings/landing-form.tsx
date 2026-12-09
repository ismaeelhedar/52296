'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ExternalLink, ImagePlus, Music2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Landing } from '@/lib/types';
import { musicChunkAction, musicFinishAction, removeMusicAction, saveLandingAction, setLandingPhotoAction } from '@/lib/actions';
import { prepareUpload } from '@/components/invite-card';
import { Spinner, Toggle, useToast } from '@/components/client';

/** Settings → «صفحة العرس»: text, sections and photos of the public page at /. */
export function LandingForm({ l, canEdit, venueName }: { l: Landing; canEdit: boolean; venueName: string }) {
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const photo = (op: Parameters<typeof setLandingPhotoAction>[0], ok: string) => start(async () => {
    const r = await setLandingPhotoAction(op);
    if (r.ok) { toast({ tone: 'ok', title: ok }); router.refresh(); } else toast({ tone: 'err', title: r.error });
  });
  const upload = async (f: File | undefined, slot: 'hero' | 'gallery') => {
    if (!f) return;
    try { photo({ slot, image: await prepareUpload(f, 1400) }, 'تم رفع الصورة'); } catch { toast({ tone: 'err', title: 'تعذّرت قراءة الصورة' }); }
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <form className="card flex flex-col gap-4" action={(fd) => start(async () => {
        const r = await saveLandingAction(fd);
        if (r.ok) { toast({ tone: 'ok', title: 'تم حفظ صفحة العرس' }); router.refresh(); } else toast({ tone: 'err', title: r.error });
      })}>
        <fieldset disabled={!canEdit} className="flex flex-col gap-4">
          <Toggle name="enabled" defaultChecked={l.enabled} label="تفعيل صفحة العرس" desc="تظهر على الرابط الرئيسي للموقع. عند الإيقاف يذهب الرابط لصفحة الدخول." />
          <div className="fld"><label htmlFor="lw">كلمة الترحيب</label><textarea id="lw" name="welcome" rows={2} className="inp !h-[80px] !py-2.5" defaultValue={l.welcome} /></div>
          <div className="fld"><label htmlFor="ls">قصتنا <span className="hint">(اختياري)</span></label><textarea id="ls" name="story" rows={5} className="inp !h-[150px] !py-2.5 leading-7" defaultValue={l.story} placeholder="كيف تعرّفتوا، الخطبة، ..." /></div>
          <div className="fld"><label htmlFor="lsc">برنامج الحفل <span className="hint">(اختياري)</span></label><textarea id="lsc" name="schedule" rows={4} className="inp !h-[130px] !py-2.5 leading-7" defaultValue={l.schedule} placeholder={'7:30 مساءً | استقبال الضيوف\n8:30 مساءً | زفّة العروس\n10:00 مساءً | العشاء'} /><div className="hint">سطر لكل فقرة: الوقت | الفقرة</div></div>
          <div className="fld"><label htmlFor="ln">ملاحظات للضيوف <span className="hint">(اختياري)</span></label><textarea id="ln" name="notes" rows={3} className="inp !h-[100px] !py-2.5 leading-7" defaultValue={l.notes} placeholder={'الرجاء عدم اصطحاب الأطفال\nيوجد موقف سيارات'} /><div className="hint">سطر لكل ملاحظة</div></div>
          <div className="fld"><label htmlFor="lc">جملة الختام</label><input id="lc" name="closing" className="inp" defaultValue={l.closing} /></div>
          <div className="border-t border-line pt-2">
            <Toggle name="envelope" defaultChecked={l.envelope} label="فتح الظرف" desc="أول ما تنفتح الصفحة يظهر ظرف مختوم بشعاركم، والضيف يضغط ليفتحه" />
            <Toggle name="musicAuto" defaultChecked={l.musicAuto} label="الموسيقى تشتغل لحالها" desc="تبدأ مع فتح الظرف (أو أول لمسة)، والضيف يقدر يطفيها بزر" />
            <Toggle name="showCountdown" defaultChecked={l.showCountdown} label="العدّ التنازلي" desc="أيام وساعات حتى العرس" />
            <Toggle name="showVenue" defaultChecked={l.showVenue} label="إظهار القاعة والخريطة للجميع" desc={`بدون تفعيل: المكان${venueName ? ` (${venueName})` : ''} يظهر فقط في بطاقات الدعوة الشخصية. أنسب لحفل خاص.`} />
          </div>
          <div className="fld"><label htmlFor="lm">رابط القاعة على Google Maps</label><input id="lm" name="mapUrl" className="inp" dir="ltr" defaultValue={l.mapUrl} placeholder="https://maps.app.goo.gl/..." /><div className="hint">من Google Maps: مشاركة ← نسخ الرابط. يظهر فقط إذا فعّلت إظهار القاعة.</div></div>
          {canEdit && <div className="flex justify-end"><button className="btn btn-pri" disabled={p}>{p ? <Spinner /> : <><Check size={18} />حفظ</>}</button></div>}
        </fieldset>
      </form>

      <aside className="flex flex-col gap-4">
        <a href="/" target="_blank" rel="noopener" className="btn btn-gold"><ExternalLink size={18} />فتح صفحة العرس</a>
        <section className="card flex flex-col gap-3">
          <h3 className="font-semibold">الصورة الرئيسية</h3>
          {l.heroVer
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={`/api/landing-photo/hero?v=${l.heroVer}`} alt="" className="w-full h-[220px] object-cover rounded-2xl" />
            : <p className="hint text-[13px]">بدونها يظهر شعار البطاقة. صورة طولية تظهر بإطار مقوّس.</p>}
          {canEdit && <div className="flex gap-2">
            <label className={`btn btn-sm btn-sec cursor-pointer ${p ? 'opacity-60 pointer-events-none' : ''}`}><ImagePlus size={16} />{l.heroVer ? 'تغيير' : 'رفع صورة'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f, 'hero'); }} /></label>
            {l.heroVer > 0 && <button type="button" className="btn btn-sm btn-ghost" disabled={p} onClick={() => photo({ slot: 'hero', image: null }, 'أُزيلت الصورة')}><Trash2 size={16} />إزالة</button>}
          </div>}
        </section>
        <MusicUpload l={l} canEdit={canEdit} />
        <section className="card flex flex-col gap-3">
          <h3 className="font-semibold">صور «لحظاتنا» <span className="hint font-normal">({l.gallery.length}/8)</span></h3>
          {l.gallery.length > 0 && <div className="grid grid-cols-3 gap-2">{l.gallery.map((v) => (
            <div key={v} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/landing-photo/g-${v}`} alt="" className="w-full aspect-square object-cover rounded-xl" />
              {canEdit && <button type="button" className="absolute top-1 end-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center" disabled={p} onClick={() => photo({ slot: 'gallery', remove: v }, 'حُذفت الصورة')} aria-label="حذف الصورة"><Trash2 size={14} /></button>}
            </div>))}</div>}
          {canEdit && l.gallery.length < 8 && <label className={`btn btn-sm btn-sec cursor-pointer self-start ${p ? 'opacity-60 pointer-events-none' : ''}`}>{p ? <Spinner /> : <ImagePlus size={16} />}إضافة صورة
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f, 'gallery'); }} /></label>}
          <p className="hint text-[12.5px]">اختياري. تذكّر أن الصفحة يراها كل من عنده الرابط.</p>
        </section>
      </aside>
    </div>
  );
}

/** Song for the wedding page, sent in 2 MB pieces (hosting limits one request to ~4.5 MB). */
function MusicUpload({ l, canEdit }: { l: Landing; canEdit: boolean }) {
  const [progress, setProgress] = useState<number | null>(null);
  const toast = useToast();
  const router = useRouter();
  const upload = async (f: File | undefined) => {
    if (!f) return;
    const mime = f.type || (/\.m4a$/i.test(f.name) ? 'audio/mp4' : 'audio/mpeg');
    if (!/^audio\//.test(mime)) { toast({ tone: 'err', title: 'اختر ملف صوت MP3 أو M4A' }); return; }
    if (f.size > 16_000_000) { toast({ tone: 'err', title: 'الملف أكبر من 16MB', desc: 'اختر نسخة أصغر من الأغنية' }); return; }
    const id = Math.random().toString(36).slice(2, 12).padEnd(10, 'x');
    const CH = 3_000_000;
    const parts = Math.ceil(f.size / CH);
    try {
      for (let i = 0; i < parts; i++) {
        setProgress(Math.round((i / parts) * 100));
        const fd = new FormData();
        fd.set('id', id); fd.set('index', String(i)); fd.set('part', f.slice(i * CH, (i + 1) * CH), 'part');
        const r = await musicChunkAction(fd);
        if (!r.ok) throw new Error(r.error);
      }
      setProgress(100);
      const r = await musicFinishAction(id, parts, mime, f.name);
      if (!r.ok) throw new Error(r.error);
      toast({ tone: 'ok', title: 'تم رفع الموسيقى' }); router.refresh();
    } catch (e) { toast({ tone: 'err', title: 'لم يكتمل الرفع', desc: e instanceof Error ? e.message : '' }); }
    finally { setProgress(null); }
  };
  return (
    <section className="card flex flex-col gap-3">
      <h3 className="font-semibold flex items-center gap-2"><Music2 size={18} className="text-gold-text" />موسيقى الصفحة</h3>
      {l.musicVer > 0 ? <>
        <div className="text-[13px] text-ink-600 truncate">{l.musicName || 'أغنية'}</div>
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <audio controls src={`/api/landing-music?v=${l.musicVer}`} className="w-full h-10" preload="none" />
      </> : <p className="hint text-[13px]">MP3 أو M4A، حتى 16MB. تشتغل من أول ما يفتح الضيف الظرف، ويقدر يطفيها.</p>}
      {canEdit && <div className="flex gap-2 items-center">
        <label className={`btn btn-sm btn-sec cursor-pointer ${progress !== null ? 'opacity-60 pointer-events-none' : ''}`}>{progress !== null ? <><Spinner />{progress}%</> : <><Music2 size={16} />{l.musicVer ? 'تغيير الأغنية' : 'رفع أغنية'}</>}
          <input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,.mp3,.m4a" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f); }} /></label>
        {l.musicVer > 0 && progress === null && <button type="button" className="btn btn-sm btn-ghost" onClick={async () => { const r = await removeMusicAction(); if (r.ok) router.refresh(); }}><Trash2 size={16} />إزالة</button>}
      </div>}
    </section>
  );
}
