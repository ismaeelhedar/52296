'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Info, QrCode, ScanLine } from 'lucide-react';
import type { Settings } from '@/lib/types';
import { saveSettingsAction } from '@/lib/actions';
import { Spinner, Toggle, useToast } from '@/components/client';
import { Crest, DividerOrn } from '@/components/ui';
import { fmtFullDate } from '@/lib/format';
import { cardImageUrl, time12 } from '@/lib/invite';
import { CardImagePicker } from './card-image';
import { LookPicker } from './look-picker';
import { LiveCard } from './live-card';
import { LinkPreviewSync } from '@/components/link-preview-sync';

export function SettingsForm({ tab, settings: st, canEdit, recent }: { tab: 'wedding' | 'checkin'; settings: Settings; canEdit: boolean; recent: { who: string; at: string; keys: string }[] }) {
  const [p, start] = useTransition();
  const [v, setV] = useState({ groom: st.groomName, bride: st.brideName, mono: st.monogram, date: st.date, time: st.time, venue: st.venueName, note: st.cardNote });
  const toast = useToast();
  const router = useRouter();
  const submit = (fd: FormData) => start(async () => {
    const r = await saveSettingsAction(fd);
    if (r.ok) { toast({ tone: 'ok', title: 'تم حفظ الإعدادات', desc: 'طُبِّقت فوراً على كل الأجهزة' }); router.refresh(); } else toast({ tone: 'err', title: r.error });
  });
  const saveBar = canEdit ? <div className="flex justify-end"><button className="btn btn-pri" disabled={p}>{p ? <Spinner /> : <><Check size={18} />حفظ الإعدادات</>}</button></div> : <div className="hint">للقراءة فقط · تحتاج صلاحية settings.edit</div>;

  if (tab === 'wedding') return (
    <form action={submit} className="grid gap-4 xl:grid-cols-[1fr_400px]">
      <fieldset disabled={!canEdit} className="card flex flex-col gap-4">
        <div className="grid sm:grid-cols-3 gap-3.5">
          <div className="fld"><label htmlFor="wn">اسم الحفل <em>*</em></label><input id="wn" name="weddingName" className="inp" defaultValue={st.weddingName} required /></div>
          <div className="fld"><label htmlFor="gn">اسم العريس <em>*</em></label><input id="gn" name="groomName" className="inp" value={v.groom} onChange={(e) => setV({ ...v, groom: e.target.value })} required /></div>
          <div className="fld"><label htmlFor="bn">اسم العروس <em>*</em></label><input id="bn" name="brideName" className="inp" value={v.bride} onChange={(e) => setV({ ...v, bride: e.target.value })} required /></div>
        </div>
        <div className="grid sm:grid-cols-3 gap-3.5">
          <div className="fld"><label htmlFor="dt">التاريخ</label><input id="dt" name="date" type="date" className="inp" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></div>
          <div className="fld"><label htmlFor="tm">وقت البدء</label><input id="tm" name="time" type="time" className="inp" value={v.time} onChange={(e) => setV({ ...v, time: e.target.value })} /></div>
          <div className="fld"><label htmlFor="tz">المنطقة الزمنية</label><select id="tz" name="timezone" className="inp" defaultValue={st.timezone}><option>Asia/Damascus</option><option>Asia/Beirut</option><option>Asia/Amman</option><option>Europe/Istanbul</option><option>Asia/Dubai</option></select><div className="hint">كل الأوقات تُعرض بهذا التوقيت</div></div>
        </div>
        <div className="grid sm:grid-cols-[1fr_1.4fr] gap-3.5">
          <div className="fld"><label htmlFor="vn">اسم القاعة</label><input id="vn" name="venueName" className="inp" value={v.venue} onChange={(e) => setV({ ...v, venue: e.target.value })} /></div>
          <div className="fld"><label htmlFor="va">العنوان</label><input id="va" name="venueAddress" className="inp" defaultValue={st.venueAddress} /></div>
        </div>
        <div className="fld"><label htmlFor="mn">الأحرف الأولى (الشعار)</label><input id="mn" name="monogram" className="inp !w-[160px]" maxLength={6} value={v.mono} onChange={(e) => setV({ ...v, mono: e.target.value })} /><div className="hint">تظهر في القائمة والبطاقات وشاشة الدخول</div></div>
        <div className="border-t border-line pt-4 flex flex-col gap-3.5">
          <h3 className="font-semibold">الألوان وبطاقة الدعوة ورسالة واتساب</h3>
          <LookPicker theme={st.theme} design={st.cardDesign} canEdit={canEdit} />
          {canEdit && <LinkPreviewSync stored={st.ogSig} inputs={{ monogram: st.monogram, groom: st.groomName.split(' ')[0], bride: st.brideName.split(' ')[0], date: fmtFullDate(st.date), time: time12(st.time), venue: st.venueName, image: cardImageUrl(st.cardImageVer), imageShape: st.cardImageShape, theme: st.theme, design: st.cardDesign }} />}
          <CardImagePicker image={cardImageUrl(st.cardImageVer)} shape={st.cardImageShape} canEdit={canEdit}
            sample={{ monogram: st.monogram, groom: st.groomName.split(' ')[0], bride: st.brideName.split(' ')[0], date: fmtFullDate(st.date), time: time12(st.time), venue: st.venueName, note: st.cardNote, guestName: 'عائلة الضيف', allowed: 3, code: 'WG-0000', payload: 'WG1:preview-only-not-a-real-invitation', theme: st.theme, design: st.cardDesign }} />
          <div className="fld"><label htmlFor="cn">سطر على البطاقة</label><input id="cn" name="cardNote" className="inp" maxLength={80} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /><div className="hint">مثلاً: الحفل خاص بالسيدات · اتركه فارغاً لإخفائه</div></div>
          <div className="fld"><label htmlFor="im">نص رسالة واتساب</label><textarea id="im" name="inviteMessage" rows={11} className="inp !h-[290px] !py-3 leading-7 resize-y" defaultValue={st.inviteMessage} />
            <div className="hint leading-6">يُستبدل تلقائياً: <span className="font-mono text-[12px]">{'{الاسم} {العروسين} {التاريخ} {الوقت} {القاعة} {ملاحظة} {العدد} {الرابط}'}</span> · السطر الذي قيمته فارغة يُحذف (مثل القاعة قبل تحديدها). لا تحذف <b>{'{الرابط}'}</b>: فيه بطاقة الضيف.</div></div>
          <div className="fld"><label htmlFor="rm">نص رسالة التذكير قبل العرس</label><textarea id="rm" name="reminderMessage" rows={8} className="inp !h-[220px] !py-3 leading-7 resize-y" defaultValue={st.reminderMessage} />
            <div className="hint">تُرسل من «إرسال الدعوات ← التذكير قبل العرس». نفس الكلمات بين الأقواس.</div></div>
          <div className="fld"><label htmlFor="th">نص رسالة الشكر بعد العرس</label><textarea id="th" name="thanksMessage" rows={5} className="inp !h-[160px] !py-3 leading-7 resize-y" defaultValue={st.thanksMessage} />
            <div className="hint">تُرسل لمن حضر فقط، من «إرسال الدعوات ← الشكر بعد العرس».</div></div>
        </div>
        {saveBar}
      </fieldset>
      <aside className="flex flex-col gap-4">
        {tab === 'wedding' && <div className="xl:sticky xl:top-24"><LiveCard data={{ monogram: v.mono, groom: v.groom.split(' ')[0] || '—', bride: v.bride.split(' ')[0] || '—', date: v.date ? fmtFullDate(v.date) : '', time: time12(v.time), venue: v.venue, note: v.note,
          guestName: 'عائلة الضيف', allowed: 3, code: 'WG-0000', payload: 'WG1:preview-only-not-a-real-invitation', image: cardImageUrl(st.cardImageVer), imageShape: st.cardImageShape, theme: st.theme, design: st.cardDesign }} /></div>}
        <div className="card"><div className="card-h"><h3>آخر التغييرات</h3></div>{recent.length ? recent.map((r, i) => <div key={i} className="kv"><span>{r.keys}</span><b className="text-[12.5px] font-medium">{r.who}</b></div>) : <p className="hint">لا تغييرات بعد</p>}</div>
      </aside>
    </form>
  );

  return (
    <form action={submit} className="grid gap-4 xl:grid-cols-2">
      <fieldset disabled={!canEdit} className="card"><div className="card-h"><h3>سلوك الاستقبال</h3><ScanLine size={20} color="var(--gt)" /></div>
        <Toggle name="partialAttendance" defaultChecked={st.partialAttendance} label="الحضور الجزئي" desc="دخول جزء من المدعوين ثم الباقي لاحقاً بنفس الرمز" />
        <Toggle name="manualSearch" defaultChecked={st.manualSearch} label="البحث اليدوي" desc="للضيوف الذين نسوا هواتفهم · يتطلب checkin.manual" />
        <Toggle name="autoReturn" defaultChecked={st.autoReturn} label="العودة التلقائية للماسح" desc="بعد نجاح التسجيل" />
        <div className="flex items-center gap-3.5 py-3"><span className="flex-1 text-[13.5px] text-ink-600">مدة الانتظار قبل العودة (ثوانٍ)</span><input name="autoReturnSeconds" type="number" min={2} max={15} className="inp !w-20 text-center num" defaultValue={st.autoReturnSeconds} /></div>
        <Toggle name="haptics" defaultChecked={st.haptics} label="الاهتزاز" desc="تنبيه مختلف لكل نتيجة: نجاح، تحذير، رفض" />
        <Toggle name="overridePolicy" defaultChecked={st.overridePolicy} label="سياسة التجاوز" desc="السماح لمن لديه checkin.override بالتجاوز مع سبب إلزامي" />
        <div className="flex items-center gap-3.5 pt-3"><span className="flex-1 text-[13.5px] text-ink-600">عدد آخر الدخولات المعروضة للموظف</span><input name="recentCount" type="number" min={1} max={20} className="inp !w-20 text-center num" defaultValue={st.recentCount} /></div>
      </fieldset>
      <div className="flex flex-col gap-4">
        <fieldset disabled={!canEdit} className="card"><div className="card-h"><h3>رموز QR</h3><QrCode size={20} color="var(--gt)" /></div>
          <div className="flex items-center gap-3.5 pb-3 border-b border-[#F2EDE2]"><span className="flex-1 text-[13.5px]"><b>الحد الأقصى للأشخاص في الدعوة</b><div className="hint">يُطبَّق عند الإضافة والاستيراد</div></span><input name="maxAllowed" type="number" min={1} max={50} className="inp !w-20 text-center num" defaultValue={st.maxAllowed} /></div>
          <Toggle name="qrExpiry" defaultChecked={st.qrExpiry} label="تاريخ انتهاء للرموز" desc="عند التفعيل تُرفض الرموز بعد التاريخ المحدد" />
          <div className="flex items-center gap-4 py-3.5 border-b border-[#F2EDE2]"><div className="flex-1"><div className="font-semibold text-sm">إعادة التوليد تُبطل القديم فوراً</div><div className="hint text-[12.5px]">قاعدة أمان ثابتة</div></div><span className="tog" aria-checked="true" role="img" aria-label="مفعّل دائماً" /></div>
          <div className="pt-3 text-[13.5px]"><b>عند مسح دعوة مكتملة</b><select name="duplicateBehaviour" defaultValue={st.duplicateBehaviour} className="inp mt-2"><option value="warn">تحذير مع تفاصيل آخر دخول</option><option value="reject">رفض فقط</option></select></div>
        </fieldset>
        <div className="card bg-[#FFFBF2] border-[#F0E2C2] flex gap-3 text-[13px] leading-7 text-ink-600"><Info size={20} color="#A86B00" className="flex-none mt-1" />تغيير هذه الإعدادات يوم الحفل يُطبَّق فوراً على كل أجهزة الاستقبال، ويُسجَّل في سجل النشاط.</div>
        {saveBar}
      </div>
    </form>
  );
}
