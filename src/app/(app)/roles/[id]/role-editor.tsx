'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Lock, Shield } from 'lucide-react';
import { MATRIX_COLS, MODULES, NAV, SPECIAL_LABELS, ALL_PERMISSIONS } from '@/lib/permissions';
import { saveRoleAction } from '@/lib/actions';
import { Spinner, useToast, useUnsavedGuard } from '@/components/client';

type R = { id: string; nameAr: string; description: string; color: string; isOwner: boolean; permissions: string[] };

export function RoleEditor({ role, users, locked, lockReason, grantable }: { role: R; users: { id: string; name: string }[]; locked: boolean; lockReason: string; grantable: string[] }) {
  const [perms, setPerms] = useState(new Set(role.permissions));
  const [name, setName] = useState(role.nameAr);
  const [desc, setDesc] = useState(role.description);
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const can = new Set(grantable);
  const init = useMemo(() => new Set(role.permissions), [role.permissions]);
  const added = [...perms].filter((x) => !init.has(x));
  const removed = [...init].filter((x) => !perms.has(x));
  const dirty = added.length + removed.length > 0 || name !== role.nameAr || desc !== role.description;
  useUnsavedGuard(dirty);
  const toggle = (k: string) => { if (locked || !can.has(k)) return; setPerms((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); };
  const setModule = (m: (typeof MODULES)[number], on: boolean) => setPerms((s) => { const n = new Set(s); [...m.std, ...m.special].forEach((a) => { const k = `${m.key}.${a}`; if (can.has(k)) on ? n.add(k) : n.delete(k); }); return n; });
  const menu = NAV.flatMap((g) => g.items).filter((i) => i.anyOf.some((x) => perms.has(x)));
  const save = () => start(async () => {
    const r = await saveRoleAction(role.id, [...perms], name, desc);
    if (r.ok) { toast({ tone: 'ok', title: 'تم حفظ الدور', desc: 'طُبِّق فوراً على الجلسات المفتوحة' }); router.refresh(); } else toast({ tone: 'err', title: 'لم يُحفظ', desc: r.error });
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[300px_1fr]">
      <div className="flex flex-col gap-4">
        <section className="card flex flex-col gap-3">
          <div className="flex items-center gap-2.5"><span className="w-11 h-11 rounded-[14px] flex items-center justify-center" style={{ background: role.color + '22', color: role.color }}><Shield size={21} /></span><div><b className="text-[17px]">{role.nameAr}</b><div className="hint">{users.length} مستخدمين</div></div></div>
          <div className="fld"><label htmlFor="rn">اسم الدور</label><input id="rn" className="inp" value={name} onChange={(e) => setName(e.target.value)} disabled={locked} /></div>
          <div className="fld"><label htmlFor="rd">الوصف</label><input id="rd" className="inp" value={desc} onChange={(e) => setDesc(e.target.value)} disabled={locked} /></div>
          {users.length > 0 && <div className="text-[12.5px] text-ink-600">المستخدمون: {users.map((u) => u.name).join('، ')}</div>}
        </section>
        <section className="card card-dark">
          <div className="text-xs text-gold mb-2.5">معاينة القائمة لهذا الدور</div>
          {menu.map((i) => <div key={i.href} className="flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] bg-white/5 mb-1.5 text-[13.5px]">{i.ar}{!i.anyOf.some((x) => init.has(x)) && <span className="ms-auto text-[11px] bg-gold text-navy-900 rounded-full px-2">جديد</span>}</div>)}
          <div className="text-xs text-[#9AA0B4] mt-2">تتحدّث فوراً عند تغيير الصلاحيات</div>
        </section>
      </div>
      <section className="card !p-0 overflow-hidden flex flex-col">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3.5 border-b border-line">
          <h3 className="flex-1 font-semibold">مصفوفة الصلاحيات <span className="hint font-normal">· {perms.size} من {ALL_PERMISSIONS.length}</span></h3>
          {locked ? <span className="badge b-mu"><Lock size={12} />{lockReason}</span> : <>
            <button className="btn btn-sm btn-ghost" onClick={() => setPerms(new Set(grantable))}>تحديد الكل</button>
            <button className="btn btn-sm btn-ghost" onClick={() => setPerms(new Set(['profile.view', 'profile.edit']))}>مسح الكل</button></>}
        </div>
        <div className="overflow-x-auto"><table className="tbl min-w-[820px] text-[13px]">
          <thead><tr><th>الوحدة</th>{MATRIX_COLS.map((c) => <th key={c.col} className="text-center">{c.ar}</th>)}<th>صلاحيات خاصة</th></tr></thead>
          <tbody>{MODULES.map((m) => {
            const all = [...m.std, ...m.special].every((a) => perms.has(`${m.key}.${a}`));
            return (
              <tr key={m.key}>
                <td><div className="font-semibold flex items-center gap-2">{m.ar}{!locked && <button className="text-[11px] text-gold-text" onClick={() => setModule(m, !all)}>{all ? 'إلغاء' : 'الكل'}</button>}</div><div className="text-xs text-ink-500 font-mono" dir="ltr" style={{ textAlign: 'end' }}>{m.key}.*</div></td>
                {MATRIX_COLS.map((c) => {
                  const action = (m.std as readonly string[]).find((a) => (c.aliases as readonly string[]).includes(a));
                  if (!action) return <td key={c.col} className="text-center text-[#D5CCB6]">—</td>;
                  const k = `${m.key}.${action}`; const on = perms.has(k); const ch = on !== init.has(k);
                  return <td key={c.col} className="text-center"><button role="checkbox" aria-checked={on} aria-label={`${m.ar} — ${c.ar}`} title={k} disabled={locked || !can.has(k)} onClick={() => toggle(k)}
                    className={`w-[22px] h-[22px] rounded-[7px] inline-flex items-center justify-center disabled:opacity-50 ${on ? 'bg-navy-900 text-gold' : 'border-[1.5px] border-[#CFC5AE] bg-white'}`} style={ch ? { boxShadow: '0 0 0 3px rgb(var(--c-g) / 0.33)' } : undefined}>{on && <Check size={13} strokeWidth={2.6} />}</button></td>;
                })}
                <td><div className="flex flex-wrap gap-1.5">{m.special.map((a) => { const k = `${m.key}.${a}`; const on = perms.has(k); return (
                  <button key={k} title={k} disabled={locked || !can.has(k)} onClick={() => toggle(k)} aria-pressed={on} className={`badge !font-medium !py-1 disabled:opacity-50 ${on ? '!bg-navy-900 !text-[#F2E3BF]' : '!bg-white border border-line-2 !text-ink-600'}`} style={on !== init.has(k) ? { boxShadow: '0 0 0 2px rgb(var(--c-g) / 0.53)' } : undefined}>{SPECIAL_LABELS[a]?.ar ?? a}</button>); })}</div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
        {dirty && !locked && (
          <div className="mt-auto flex flex-wrap items-center gap-3 px-4 py-3 bg-navy-900 text-ivory">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E6B450]" /><b className="text-[13.5px]">{added.length + removed.length} تغييرات غير محفوظة</b>
            <span className="text-[#9AA0B4] text-[12.5px] font-mono" dir="ltr">{[...added.map((x) => '+' + x), ...removed.map((x) => '−' + x)].slice(0, 3).join('  ')}</span>
            <span className="ms-auto flex gap-2"><button className="btn btn-sm bg-white/10 text-ivory" onClick={() => { setPerms(new Set(role.permissions)); setName(role.nameAr); setDesc(role.description); }}>تجاهل</button>
              <button className="btn btn-sm btn-gold" disabled={p} onClick={save}>{p ? <Spinner /> : 'حفظ الدور'}</button></span>
          </div>
        )}
      </section>
    </div>
  );
}
