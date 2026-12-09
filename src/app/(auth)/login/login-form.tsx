'use client';

import { useActionState, useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, ChevronLeft } from 'lucide-react';
import { loginAction, setupOwnerAction } from '@/lib/actions';
import { Spinner } from '@/components/client';

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  const [show, setShow] = useState(false);
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={next} />
      <div className="fld">
        <label htmlFor="identifier">البريد الإلكتروني أو اسم المستخدم</label>
        <div className="relative"><Mail size={18} className="absolute top-3 start-3.5 text-ink-500" />
          <input id="identifier" name="identifier" className="inp ps-10" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" required dir="ltr" style={{ textAlign: 'start' }} /></div>
      </div>
      <div className="fld">
        <label htmlFor="password">كلمة المرور</label>
        <div className="relative"><Lock size={18} className="absolute top-3 start-3.5 text-ink-500" />
          <input id="password" name="password" type={show ? 'text' : 'password'} className="inp ps-10 pe-11" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required aria-invalid={state?.ok === false} />
          <button type="button" className="absolute top-2.5 end-3 text-gold-text p-0.5" onClick={() => setShow(!show)} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
        {state?.ok === false && <div className="ferr" role="alert">{state.error}</div>}
      </div>
      <div className="flex justify-between items-center text-[13.5px]">
        <label className="flex items-center gap-2"><input type="checkbox" name="remember" defaultChecked className="cbx" />تذكّرني على هذا الجهاز</label>
        <span className="text-ink-500 text-[12.5px]">نسيت كلمة المرور؟ اطلب من المالك تعيين واحدة جديدة</span>
      </div>
      <button className="btn btn-pri btn-lg w-full" disabled={pending}>{pending ? <Spinner /> : <>تسجيل الدخول <ChevronLeft size={18} className="ltr:rotate-180" /></>}</button>
      <div className="flex items-center gap-2.5 text-ink-500 text-[12.5px]"><ShieldCheck size={16} color="#1F7A4D" />لا يوجد تسجيل عام، الحسابات يُنشئها المالك فقط</div>
    </form>
  );
}

export function SetupForm({ username }: { username: string }) {
  const [state, action, pending] = useActionState(setupOwnerAction, null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="fld">
        <label>اسم المستخدم للدخول</label>
        <input className="inp" value={username} readOnly dir="ltr" style={{ textAlign: 'start' }} />
      </div>
      <div className="fld">
        <label htmlFor="password">كلمة المرور الجديدة</label>
        <div className="relative"><Lock size={18} className="absolute top-3 start-3.5 text-ink-500" />
          <input id="password" name="password" type={show ? 'text' : 'password'} className="inp ps-10 pe-11" minLength={8} required autoComplete="new-password" />
          <button type="button" className="absolute top-2.5 end-3 text-gold-text p-0.5" onClick={() => setShow(!show)} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
        <div className="hint">8 أحرف على الأقل</div>
      </div>
      <div className="fld">
        <label htmlFor="confirm">تأكيد كلمة المرور</label>
        <input id="confirm" name="confirm" type={show ? 'text' : 'password'} className="inp" minLength={8} required autoComplete="new-password" aria-invalid={state?.ok === false} />
        {state?.ok === false && <div className="ferr" role="alert">{state.error}</div>}
      </div>
      <button className="btn btn-pri btn-lg w-full" disabled={pending}>{pending ? <Spinner /> : <>حفظ والدخول <ChevronLeft size={18} className="ltr:rotate-180" /></>}</button>
      <div className="flex items-center gap-2.5 text-ink-500 text-[12.5px]"><ShieldCheck size={16} color="#1F7A4D" />تظهر هذه الشاشة مرة واحدة فقط، قبل تعيين أول كلمة مرور</div>
    </form>
  );
}
