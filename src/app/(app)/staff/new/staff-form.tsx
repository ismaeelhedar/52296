'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Send, ShieldCheck } from 'lucide-react';
import { createStaffAction } from '@/lib/actions';
import { Spinner, useToast } from '@/components/client';

export function StaffForm({ roles }: { roles: { id: string; name: string; desc: string; count: number }[] }) {
  const [role, setRole] = useState(roles.find((r) => r.id === 'reception_staff')?.id ?? roles[0].id);
  const [err, setErr] = useState('');
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <form className="grid gap-4 xl:grid-cols-2" action={(fd) => start(async () => {
      fd.set('roleId', role);
      const r = await createStaffAction(fd);
      if (r.ok) { toast({ tone: 'ok', title: 'تم إنشاء الحساب', desc: 'يستطيع الموظف الدخول باسم المستخدم وكلمة المرور' }); router.push(`/staff/${r.data!.id}`); } else setErr(r.error);
    })}>
      <section className="card flex flex-col gap-4"><h3 className="font-semibold">بيانات الحساب</h3>
        <div className="grid sm:grid-cols-2 gap-3.5">
          <div className="fld"><label htmlFor="fn">الاسم الكامل <em>*</em></label><input id="fn" name="fullName" className="inp" required minLength={2} /></div>
          <div className="fld"><label htmlFor="un">اسم المستخدم <em>*</em></label><input id="un" name="username" className="inp" dir="ltr" required pattern="[A-Za-z0-9._]{3,30}" /><div className="hint">للدخول بدل البريد</div></div>
        </div>
        <div className="fld"><label htmlFor="pw">كلمة المرور <em>*</em></label><input id="pw" name="password" type="text" className="inp" dir="ltr" required minLength={8} autoComplete="off" /><div className="hint">8 أحرف على الأقل · أعطها للموظف، ويستطيع تغييرها من ملفه الشخصي</div></div>
        <div className="fld"><label htmlFor="em">البريد الإلكتروني</label><div className="relative"><Mail size={18} className="absolute top-3 start-3.5 text-ink-500" /><input id="em" name="email" type="email" className="inp ps-10" dir="ltr" /></div></div>
        <div className="fld"><label htmlFor="ph">رقم الهاتف</label><input id="ph" name="phone" className="inp num" dir="ltr" inputMode="tel" /></div>
        <div className="fld"><label htmlFor="en">المدخل المعتاد</label><select id="en" name="entrance" className="inp"><option>الباب الرئيسي</option><option>مدخل العائلة</option><option>متنقّل</option><option>—</option></select><div className="hint">للتقارير فقط، لا يقيّد الصلاحيات</div></div>
        <div className="fld"><label htmlFor="nt">ملاحظات داخلية</label><textarea id="nt" name="notes" className="inp" /></div>
        {err && <div className="ferr text-sm" role="alert">{err}</div>}
      </section>
      <section className="card flex flex-col gap-3"><h3 className="font-semibold">الدور والصلاحيات</h3>
        <div role="radiogroup" className="flex flex-col gap-2.5">{roles.map((r) => (
          <button type="button" role="radio" aria-checked={role === r.id} key={r.id} onClick={() => setRole(r.id)} className={`text-start rounded-2xl p-3.5 flex gap-3 border-[1.5px] ${role === r.id ? 'border-gold bg-[#FFFBF2]' : 'border-line bg-white'}`}>
            <span className={`w-[18px] h-[18px] rounded-full flex-none mt-0.5 ${role === r.id ? 'border-[5px] border-navy-900' : 'border-[1.5px] border-[#CFC5AE]'}`} />
            <div><b className="text-sm">{r.name}</b><div className="hint text-[12.5px] mt-0.5">{r.desc} · {r.count} صلاحية</div></div>
          </button>))}</div>
        <div className="mt-auto bg-ivory border border-line rounded-2xl p-3.5 text-[13px] leading-7 text-ink-600 flex gap-2.5"><ShieldCheck size={18} color="#1F7A4D" className="flex-none mt-1" />الحساب الجديد لا يحصل على أي صلاحية خارج دوره. لا يستطيع الموظف تغيير دوره بنفسه.</div>
        <button className="btn btn-pri" disabled={p}>{p ? <Spinner /> : <><Send size={18} />إنشاء الحساب</>}</button>
      </section>
    </form>
  );
}
