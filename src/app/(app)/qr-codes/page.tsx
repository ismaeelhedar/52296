import Link from 'next/link';
import { Download, Eye, History } from 'lucide-react';
import { requirePermission } from '@/lib/session';
import { db } from '@/lib/store';
import { summaries } from '@/lib/derive';
import { fmtDateTime, QR_LABEL } from '@/lib/format';
import type { DisplayQrStatus } from '@/lib/types';
import { AttCell, CatDot, PageHead, QrBadge } from '@/components/ui';
import { GenerateMissing } from './generate-missing';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'رموز QR' };

export default async function QrPage({ searchParams }: { searchParams: Promise<{ filter?: string; page?: string }> }) {
  const s = await requirePermission('qr.view', 'qr.generate');
  const { filter = '', page: pg = '1' } = await searchParams;
  const st = db();
  const sm = summaries();
  const gs = st.guests.filter((g) => !g.archivedAt);
  const counts = (k: DisplayQrStatus | '') => gs.filter((g) => !k || sm.get(g.id)!.display === k).length;
  const list = gs.filter((g) => !filter || sm.get(g.id)!.display === filter);
  const page = Math.max(1, Number(pg)); const PER = 25; const pages = Math.max(1, Math.ceil(list.length / PER));
  const missing = gs.filter((g) => sm.get(g.id)!.display === 'none').map((g) => g.id);
  const tiles: [DisplayQrStatus | '', string][] = [['', 'الكل'], ['active', 'فعّال'], ['partial', 'جزئي'], ['used', 'مكتمل'], ['revoked', 'ملغى'], ['none', 'غير مولَّد']];
  return (
    <>
      <PageHead crumbs={['رموز QR', 'كل الرموز']} title="رموز QR" desc="كل دعوة لها رمز واحد فعّال. التجديد يُبطل القديم فوراً."
        actions={<>
          {s.permissions.has('qr.export') && <a className="btn btn-sec" href="/api/export/qr"><Download size={18} />تصدير التقرير</a>}
          {s.permissions.has('qr.generate') && <GenerateMissing ids={missing} />}
        </>} />
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {tiles.map(([k, l]) => (
          <Link key={k || 'all'} href={`/qr-codes${k ? `?filter=${k}` : ''}`} className="card !py-3.5 !px-4" style={{ borderColor: filter === k ? 'var(--g)' : undefined }}>
            <span className={`badge ${k ? QR_LABEL[k].cls : 'b-gd'}`}><i />{l}</span><b className="num block text-[26px] mt-2">{counts(k)}</b>
          </Link>
        ))}
      </div>
      <section className="card !p-0 overflow-hidden">
        <div className="overflow-x-auto"><table className="tbl min-w-[820px]"><thead><tr><th>الضيف</th><th>الفئة</th><th>حالة الرمز</th><th>تاريخ التوليد</th><th>الاستخدام</th><th className="text-end">الإجراءات</th></tr></thead><tbody>
          {list.slice((page - 1) * PER, page * PER).map((g) => {
            const x = sm.get(g.id)!; const c = st.categories.find((c) => c.id === g.categoryId)!;
            return (
              <tr key={g.id}>
                <td><Link href={`/guests/${g.id}`}><div className="font-semibold">{g.fullName}</div><div className="text-xs text-ink-500 font-mono">{g.code}</div></Link></td>
                <td><CatDot color={c.color} name={c.nameAr} /></td><td><QrBadge status={x.display} /></td>
                <td className="text-ink-600 text-[13px]">{x.qr ? fmtDateTime(x.qr.generatedAt) : '—'}</td>
                <td>{x.display === 'none' ? <span className="hint">—</span> : <AttCell allowed={g.allowed} checked={x.checkedIn} />}</td>
                <td className="text-end"><span className="inline-flex gap-1.5">
                  <Link href={`/guests/${g.id}`} className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" aria-label="فتح"><Eye size={16} /></Link>
                  <Link href={`/guests/${g.id}`} className="ibtn !w-[34px] !h-[34px] !rounded-[10px]" aria-label="السجل"><History size={16} /></Link>
                </span></td>
              </tr>
            );
          })}
        </tbody></table></div>
        <div className="flex justify-between items-center px-4 py-2.5 border-t border-line text-[12.5px] text-ink-500">
          <span>{list.length} دعوة</span>
          <div className="flex gap-1.5">{page > 1 && <Link className="btn btn-sm btn-ghost" href={`/qr-codes?filter=${filter}&page=${page - 1}`}>السابق</Link>}<span className="btn btn-sm btn-sec num">{page} / {pages}</span>{page < pages && <Link className="btn btn-sm btn-ghost" href={`/qr-codes?filter=${filter}&page=${page + 1}`}>التالي</Link>}</div>
        </div>
      </section>
    </>
  );
}
