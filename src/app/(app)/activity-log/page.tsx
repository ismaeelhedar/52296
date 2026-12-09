import Link from 'next/link';
import { Download, Lock } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { fmtDateTime } from '@/lib/format';
import { PageHead } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'سجل النشاط' };

const TONE = (a: string) => /reject|suspend|revok|override/.test(a) ? 'b-er' : /correct|undo|regenerat/.test(a) ? 'b-wa' : /checkin|login/.test(a) ? 'b-ok' : /roles|settings/.test(a) ? 'b-in' : 'b-mu';

export default async function ActivityLog({ searchParams }: { searchParams: Promise<{ user?: string; module?: string; sel?: string }> }) {
  const s = await requirePermission('activity.view');
  const sp = await searchParams;
  const st = db();
  const name = (id: string) => st.users.find((u) => u.id === id)?.fullName ?? '—';
  let list = st.activity;
  if (sp.user) list = list.filter((a) => a.actorId === sp.user);
  if (sp.module) list = list.filter((a) => a.module === sp.module);
  const sel = list.find((a) => a.id === sp.sel) ?? list[0];
  const modules = [...new Set(st.activity.map((a) => a.module))];
  const q = (patch: Record<string, string>) => `/activity-log?${new URLSearchParams({ ...(sp as Record<string, string>), ...patch })}`;
  return (
    <>
      <PageHead crumbs={['التحليلات', 'سجل النشاط']} title="سجل التدقيق" desc="للقراءة فقط · لا يمكن تعديل أو حذف أي حدث من اللوحة"
        actions={s.permissions.has('activity.export') ? <a className="btn btn-sec" href="/api/export/activity"><Download size={18} />تصدير</a> : undefined} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <section className="card !p-0 overflow-hidden">
          <form className="flex flex-wrap gap-2 p-4" action="/activity-log">
            <select name="user" defaultValue={sp.user ?? ''} className="chip !pe-8" aria-label="المستخدم"><option value="">المستخدم: الكل</option>{st.users.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select>
            <select name="module" defaultValue={sp.module ?? ''} className="chip !pe-8" aria-label="الوحدة"><option value="">الوحدة: الكل</option>{modules.map((m) => <option key={m} value={m}>{m}</option>)}</select>
            <button className="btn btn-sm btn-pri">تطبيق</button>
          </form>
          {list.length === 0 ? <p className="hint p-6">لا توجد أحداث بعد. جرّب تسجيل دخول ضيف أو تعديل دعوة وستظهر هنا.</p> : (
            <div className="overflow-x-auto"><table className="tbl text-[13px] min-w-[700px]"><thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>الوحدة</th><th>الكيان</th></tr></thead>
              <tbody>{list.slice(0, 100).map((a) => (
                <tr key={a.id} className={sel?.id === a.id ? 'sel' : ''}>
                  <td className="num font-mono text-xs text-ink-500"><Link href={q({ sel: a.id })}>{fmtDateTime(a.at)}</Link></td><td className="font-semibold">{name(a.actorId)}</td>
                  <td><Link href={q({ sel: a.id })} className={`badge ${TONE(a.action)} font-mono !font-medium !text-[11.5px]`}>{a.action}</Link></td><td className="text-ink-600">{a.module}</td><td className="text-ink-600 font-mono text-xs">{a.entityId}</td>
                </tr>))}</tbody></table></div>
          )}
        </section>
        {sel && (
          <section className="card flex flex-col gap-3 self-start">
            <div className="card-h !mb-0"><h3>تفاصيل الحدث</h3><span className={`badge ${TONE(sel.action)} font-mono`}>{sel.action}</span></div>
            {[['المنفّذ', name(sel.actorId)], ['الوحدة', sel.module], ['الكيان', `${sel.entity} · ${sel.entityId}`], ['الوقت', fmtDateTime(sel.at)]].map(([a, b]) => <div key={a} className="kv"><span>{a}</span><b className="font-medium text-[13px]">{b}</b></div>)}
            <pre className="font-mono text-[11.5px] leading-6 bg-navy-900 text-[#D9D4C7] rounded-xl p-3.5 overflow-x-auto" dir="ltr">{JSON.stringify(sel.meta, null, 2)}</pre>
            <div className="hint flex gap-1.5 items-center"><Lock size={14} />لا تُخزَّن كلمات مرور أو رموز نصية</div>
          </section>
        )}
      </div>
    </>
  );
}
