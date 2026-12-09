'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Lock, LogOut, Unlock } from 'lucide-react';
import { changeRoleAction, resetStaffPasswordAction, revokeSessionsAction, setStaffStatusAction } from '@/lib/actions';
import { useToast } from '@/components/client';

export function StaffActions({ userId, status, roleId, roles, can, self }: { userId: string; status: string; roleId: string; roles: { id: string; name: string }[]; can: { edit: boolean; deactivate: boolean; revoke: boolean }; self: boolean }) {
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const done = (r: { ok: boolean; error?: string }, msg: string) => { toast(r.ok ? { tone: 'ok', title: msg } : { tone: 'err', title: (r as { error: string }).error }); router.refresh(); };
  if (self) return <span className="hint">هذا حسابك · لا يمكنك تغيير دورك أو حالتك</span>;
  return (
    <div className="flex flex-wrap gap-2 items-center">
      {can.edit && <select className="chip !pe-8" defaultValue={roleId} disabled={p} aria-label="تغيير الدور" onChange={(e) => start(async () => done(await changeRoleAction(userId, e.target.value), 'تم تغيير الدور'))}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
      {can.edit && <button className="btn btn-sm btn-sec" disabled={p} onClick={() => { const pw = prompt('كلمة المرور الجديدة (8 أحرف على الأقل):'); if (pw) start(async () => done(await resetStaffPasswordAction(userId, pw), 'تم تعيين كلمة المرور')); }}><KeyRound size={15} />كلمة مرور جديدة</button>}
      {can.revoke && <button className="btn btn-sm btn-sec" disabled={p} onClick={() => start(async () => done(await revokeSessionsAction(userId), 'أُنهيت كل الجلسات'))}><LogOut size={15} />إنهاء الجلسات</button>}
      {can.deactivate && (status === 'active'
        ? <button className="btn btn-sm btn-dan" disabled={p} onClick={() => confirm('إيقاف هذا الحساب وإنهاء جلساته؟') && start(async () => done(await setStaffStatusAction(userId, 'suspended'), 'تم إيقاف الحساب'))}><Lock size={15} />إيقاف الحساب</button>
        : <button className="btn btn-sm btn-sec" disabled={p} onClick={() => start(async () => done(await setStaffStatusAction(userId, 'active'), 'أُعيد تفعيل الحساب'))}><Unlock size={15} />إعادة التفعيل</button>)}
    </div>
  );
}
