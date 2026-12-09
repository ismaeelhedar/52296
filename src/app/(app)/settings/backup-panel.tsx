'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, DatabaseBackup, Download, Upload } from 'lucide-react';
import { restoreBackupAction } from '@/lib/actions';
import { Spinner, useToast } from '@/components/client';

export function BackupPanel({ last, counts }: { last: string | null; counts: { guests: number; tx: number; staff: number } }) {
  const [file, setFile] = useState<File | null>(null);
  const [word, setWord] = useState('');
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const restore = () => start(async () => {
    if (!file) return;
    const r = await restoreBackupAction(await file.text(), word);
    if (r.ok) { toast({ tone: 'ok', title: 'تم الاسترجاع' }); router.push('/app'); router.refresh(); }
    else toast({ tone: 'err', title: r.error });
  });
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="card flex flex-col gap-3.5">
        <div className="card-h"><h3>تنزيل نسخة احتياطية</h3><DatabaseBackup size={20} color="var(--gt)" /></div>
        <p className="text-[13.5px] text-ink-600 leading-7">ملف واحد فيه كل شيء: {counts.guests} دعوة، {counts.tx} عملية حضور، {counts.staff} حساب، الإعدادات وصورة البطاقة. احفظه في مكان آمن (Google Drive أو بريدك) قبل العرس وبعده.</p>
        <div className="flex gap-2.5 rounded-xl bg-[#FFFBF2] border border-[#F0E2C2] p-3 text-[13px] leading-6"><AlertTriangle size={17} color="#A86B00" className="flex-none mt-0.5" />لا تشارك الملف مع أحد: فيه مفتاح رموز الدعوات وكلمات المرور (مشفّرة).</div>
        <div className="flex items-center gap-3 mt-auto">
          <a className="btn btn-pri" href="/api/backup" onClick={() => setTimeout(() => router.refresh(), 1500)}><Download size={18} />تنزيل النسخة الآن</a>
          <span className="hint text-[12.5px]">آخر نسخة: {last ?? 'لم تُنزَّل بعد'}</span>
        </div>
      </section>
      <section className="card flex flex-col gap-3.5">
        <div className="card-h"><h3>استرجاع من نسخة</h3><Upload size={20} color="#B23A3A" /></div>
        <p className="text-[13.5px] text-ink-600 leading-7">يستبدل <b>كل</b> البيانات الحالية بمحتوى الملف. استخدمه فقط إذا ضاعت البيانات أو انتقلت لقاعدة جديدة. قد يُطلب من الجميع تسجيل الدخول من جديد.</p>
        <label className="btn btn-sec cursor-pointer self-start"><Upload size={17} />{file ? file.name : 'اختر ملف النسخة (.json)'}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <div className="fld"><label htmlFor="cw">للتأكيد اكتب: <b>استرجاع</b></label><input id="cw" className="inp !w-[220px]" value={word} onChange={(e) => setWord(e.target.value)} /></div>
        <button className="btn btn-danf self-start" disabled={!file || word.trim() !== 'استرجاع' || p} onClick={restore}>{p ? <Spinner /> : 'استبدال البيانات بالنسخة'}</button>
      </section>
    </div>
  );
}
