'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { changePasswordAction, saveProfileAction, setLocaleAction } from '@/lib/actions';
import { Spinner, useToast } from '@/components/client';

export function ProfileForm({ name, phone, email, username, canEdit }: { name: string; phone: string; email: string; username: string; canEdit: boolean }) {
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4">
    <form className="flex flex-col gap-4" action={(fd) => start(async () => { const r = await saveProfileAction(fd); toast(r.ok ? { tone: 'ok', title: 'تم الحفظ' } : { tone: 'err', title: r.error }); router.refresh(); })}>
      <fieldset disabled={!canEdit} className="card flex flex-col gap-3.5"><h3 className="font-semibold">المعلومات الشخصية</h3>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="fld"><label htmlFor="pn">الاسم الكامل</label><input id="pn" name="fullName" className="inp" defaultValue={name} required /></div>
          <div className="fld"><label>اسم المستخدم</label><input className="inp" value={username} disabled dir="ltr" readOnly /></div>
          <div className="fld"><label>البريد الإلكتروني</label><input className="inp" value={email} disabled dir="ltr" readOnly /></div>
          <div className="fld"><label htmlFor="pp">الهاتف</label><input id="pp" name="phone" className="inp num" dir="ltr" defaultValue={phone} /></div>
        </div>
        <div className="flex items-center gap-3.5"><span className="flex-1 text-[13.5px]"><b>لغة الواجهة</b><div className="hint">تُحفظ لحسابك</div></span>
          <div className="seg"><button type="button" className="on" onClick={() => start(() => setLocaleAction('ar'))}>العربية</button><button type="button" onClick={() => start(() => setLocaleAction('en'))}>English</button></div></div>
        <div className="flex justify-end"><button className="btn btn-pri" disabled={p}>{p ? <Spinner /> : <><Check size={18} />حفظ</>}</button></div>
      </fieldset>
    </form>
    <form className="card flex flex-col gap-3.5" action={(fd) => start(async () => { const r = await changePasswordAction(fd); toast(r.ok ? { tone: 'ok', title: 'تم تغيير كلمة المرور', desc: 'خرجت الأجهزة الأخرى من حسابك' } : { tone: 'err', title: r.error }); })}>
      <h3 className="font-semibold">تغيير كلمة المرور</h3>
      <div className="grid sm:grid-cols-3 gap-3.5">
        <div className="fld"><label htmlFor="cp">الحالية</label><input id="cp" name="current" type="password" className="inp" required autoComplete="current-password" /></div>
        <div className="fld"><label htmlFor="np">الجديدة</label><input id="np" name="password" type="password" className="inp" required minLength={8} autoComplete="new-password" /></div>
        <div className="fld"><label htmlFor="np2">تأكيد الجديدة</label><input id="np2" name="confirm" type="password" className="inp" required minLength={8} autoComplete="new-password" /></div>
      </div>
      <div className="flex justify-end"><button className="btn btn-sec" disabled={p}>{p ? <Spinner /> : 'تغيير كلمة المرور'}</button></div>
    </form>
    </div>
  );
}
