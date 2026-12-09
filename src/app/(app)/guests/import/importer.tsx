'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Download, FileUp, Upload } from 'lucide-react';
import { importGuestsAction } from '@/lib/actions';
import { normalizePhone, isValidPhone } from '@/lib/normalize';
import { Spinner, useToast } from '@/components/client';

const FIELDS = [{ k: 'fullName', l: 'الاسم الكامل', req: true }, { k: 'phone', l: 'الهاتف' }, { k: 'category', l: 'الفئة' }, { k: 'allowed', l: 'العدد المسموح', req: true }, { k: 'notes', l: 'ملاحظات' }] as const;
type Key = (typeof FIELDS)[number]['k'];

function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',' || c === ';') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** Excel (.xlsx): first sheet, every cell as text. Phone numbers Excel stored as numbers keep their digits. */
async function parseXlsx(f: File): Promise<string[][]> {
  const { default: readXlsxFile } = await import('read-excel-file');
  const rows = await readXlsxFile(f);
  return rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : String(c)))).filter((r) => r.some((x) => x.trim()));
}

const TEMPLATE = '﻿الاسم,الهاتف,الفئة,العدد,ملاحظات\nعائلة الخطيب,0944551220,العائلة,4,\nلين وعمر,0999342861,الأصدقاء,2,طاولة 7\n';

export function Importer({ categories, existingPhones, maxAllowed }: { categories: string[]; existingPhones: string[]; maxAllowed: number }) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [file, setFile] = useState('');
  const [map, setMap] = useState<Record<Key, number>>({ fullName: 0, phone: 1, category: 2, allowed: 3, notes: 4 });
  const [filter, setFilter] = useState<'all' | 'ok' | 'wa' | 'er'>('all');
  const [skipErrors, setSkipErrors] = useState(true);
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const step = rows ? 3 : 1;

  const checked = useMemo(() => {
    if (!rows) return [];
    const seen = new Set<string>();
    const ex = new Set(existingPhones);
    return rows.slice(1).map((r, i) => {
      const v = { fullName: r[map.fullName] ?? '', phone: r[map.phone] ?? '', category: r[map.category] ?? '', allowed: Number(r[map.allowed] ?? 1), notes: r[map.notes] ?? '' };
      let tone: 'ok' | 'wa' | 'er' = 'ok'; let msg = 'جاهز';
      const np = v.phone ? normalizePhone(v.phone) : '';
      if (!v.fullName.trim()) { tone = 'er'; msg = 'الاسم مطلوب'; }
      else if (v.phone && !isValidPhone(v.phone)) { tone = 'er'; msg = 'رقم هاتف غير صالح'; }
      else if (!Number.isInteger(v.allowed) || v.allowed < 1) { tone = 'er'; msg = 'العدد غير صالح'; }
      else if (v.allowed > maxAllowed) { tone = 'er'; msg = `العدد أكبر من الحد (${maxAllowed})`; }
      else if (np && ex.has(np)) { tone = 'wa'; msg = 'الهاتف مسجّل لضيف موجود'; }
      else if (np && seen.has(np)) { tone = 'wa'; msg = 'مكرر داخل الملف'; }
      else if (v.category && !categories.includes(v.category.trim())) { tone = 'wa'; msg = 'فئة غير معروفة ← «أخرى»'; }
      if (np) seen.add(np);
      return { line: i + 2, v, tone, msg };
    });
  }, [rows, map, existingPhones, categories, maxAllowed]);
  const counts = { all: checked.length, ok: checked.filter((c) => c.tone === 'ok').length, wa: checked.filter((c) => c.tone === 'wa').length, er: checked.filter((c) => c.tone === 'er').length };
  const importable = checked.filter((c) => c.tone !== 'er');

  const onFile = async (f: File) => {
    if (f.size > 5_000_000) { toast({ tone: 'err', title: 'الملف أكبر من 5MB' }); return; }
    let parsed: string[][];
    if (/\.xlsx$/i.test(f.name)) {
      try { parsed = await parseXlsx(f); } catch (err) { console.error(err); toast({ tone: 'err', title: 'تعذّرت قراءة ملف Excel', desc: 'تأكد أنه ‎.xlsx‎ (وليس ‎.xls‎ القديم)' }); return; }
    } else if (/\.xls$/i.test(f.name)) {
      toast({ tone: 'err', title: 'صيغة ‎.xls‎ القديمة غير مدعومة', desc: 'افتح الملف في Excel واحفظه ‎.xlsx‎' }); return;
    } else parsed = parseCsv(await f.text());
    if (parsed.length > 5001) { toast({ tone: 'err', title: 'الحد الأقصى 5000 صف' }); return; }
    setFile(f.name); setRows(parsed);
  };
  const commit = () => start(async () => {
    if (counts.er && !skipErrors) { toast({ tone: 'err', title: 'صحّح الأخطاء أو اختر تخطّيها' }); return; }
    const r = await importGuestsAction(importable.map((c) => c.v));
    if (r.ok) { toast({ tone: 'ok', title: `تم استيراد ${r.data!.created} ضيفاً` }); router.push('/guests'); router.refresh(); }
    else toast({ tone: 'err', title: 'لم يُستورد شيء', desc: r.error });
  });

  return (
    <>
      <section className="card !py-4 flex flex-wrap items-center gap-3">
        {['رفع الملف', 'مطابقة الأعمدة', 'المعاينة والتحقق', 'النتيجة'].map((t, i) => (
          <div key={t} className="flex items-center gap-2.5">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[13px] font-bold ${i + 1 < step ? 'bg-ok text-white' : i + 1 === step ? 'bg-navy-900 text-ivory' : 'bg-[#E9E1CF] text-ink-500'}`}>{i + 1 < step ? <Check size={14} /> : i + 1}</span>
            <span className={`text-[13.5px] ${i + 1 === step ? 'font-semibold' : 'text-ink-500'}`}>{t}</span>{i < 3 && <span className="w-10 h-0.5 bg-line-2" />}
          </div>
        ))}
        <a className="btn btn-sm btn-ghost ms-auto" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`} download="guests-template.csv"><Download size={15} />تنزيل القالب</a>
      </section>
      {!rows ? (
        <label className="card border-dashed !border-2 flex flex-col items-center justify-center gap-3 py-16 cursor-pointer text-center">
          <span className="w-16 h-16 rounded-full bg-gold-tint text-gold-text flex items-center justify-center"><FileUp size={30} /></span>
          <b className="text-lg">اختر ملف Excel أو CSV</b><span className="hint text-[13px]">حتى 5000 صف · لا تُنفَّذ أي معادلات</span>
          <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        </label>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
          <section className="card !p-0 overflow-hidden">
            <div className="flex flex-wrap gap-2 p-4">{(['all', 'ok', 'wa', 'er'] as const).map((k) => <button key={k} onClick={() => setFilter(k)} className={`chip ${filter === k ? 'on' : ''}`}>{{ all: 'الكل', ok: 'صالحة', wa: 'تحذير', er: 'أخطاء' }[k]} {counts[k]}</button>)}<span className="ms-auto hint self-center">{file}</span></div>
            <div className="overflow-x-auto max-h-[60vh]"><table className="tbl"><thead><tr><th>صف</th><th>الاسم</th><th className="text-end">الهاتف</th><th>الفئة</th><th>العدد</th><th>النتيجة</th></tr></thead><tbody>
              {checked.filter((c) => filter === 'all' || c.tone === filter).slice(0, 300).map((c) => (
                <tr key={c.line} style={{ background: c.tone === 'er' ? '#FFF8F8' : c.tone === 'wa' ? '#FFFCF4' : undefined }}>
                  <td className="num text-ink-500">{c.line}</td><td className="font-semibold">{c.v.fullName || <span className="text-err-text">فارغ</span>}</td><td className="num text-end" dir="ltr">{c.v.phone}</td><td>{c.v.category}</td><td className="num font-bold">{c.v.allowed}</td>
                  <td><span className={`badge b-${c.tone}`}><i />{c.msg}</span></td>
                </tr>))}
            </tbody></table></div>
          </section>
          <aside className="flex flex-col gap-4">
            <section className="card"><div className="card-h"><h3>مطابقة الأعمدة</h3></div>
              {FIELDS.map((f) => (
                <div key={f.k} className="kv"><span>{f.l}{'req' in f && f.req ? ' *' : ''}</span>
                  <select className="chip !h-8" value={map[f.k]} onChange={(e) => setMap({ ...map, [f.k]: Number(e.target.value) })}>{rows[0].map((h, i) => <option key={i} value={i}>{h || `عمود ${i + 1}`}</option>)}</select></div>
              ))}</section>
            <section className="card bg-ivory text-[13px] leading-7 text-ink-600"><b className="text-ink-900 text-sm">ماذا سيحدث؟</b><br />
              • تُستورد {importable.length} دعوة ({counts.wa} بتحذير)<br />• {counts.er} صفاً فيها أخطاء {skipErrors ? 'ستُتخطّى' : 'تمنع الاستيراد'}<br />• العملية دفعة واحدة: إمّا تنجح كلها أو لا شيء
              <label className="flex items-center gap-2 mt-2"><input type="checkbox" className="cbx" checked={skipErrors} onChange={(e) => setSkipErrors(e.target.checked)} />تخطّي الصفوف التي فيها أخطاء</label></section>
            <div className="flex gap-2"><button className="btn btn-sec flex-1" onClick={() => setRows(null)}>رجوع</button><button className="btn btn-pri flex-1" disabled={p || !importable.length} onClick={commit}>{p ? <Spinner /> : <><Upload size={17} />استيراد {importable.length}</>}</button></div>
          </aside>
        </div>
      )}
    </>
  );
}
