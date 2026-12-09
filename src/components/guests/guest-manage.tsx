'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, Ban, Edit3, ExternalLink, MoreHorizontal, PlayCircle, Trash2 } from 'lucide-react';
import { archiveGuestAction, deleteGuestAction, generateQrAction, revokeQrAction } from '@/lib/actions';
import { Modal, Spinner, useToast } from '@/components/client';

export type ManageGuest = { id: string; name: string; code: string; hasActive: boolean; attended: number; archived: boolean };
export type ManageCan = { edit: boolean; revoke: boolean; generate: boolean; del: boolean; archive: boolean };

type Confirm = 'stop' | 'delete' | null;

/** Edit · stop / restart the invitation · archive · delete — with plain-language confirmations. */
function useManage(g: ManageGuest, after?: () => void) {
  const [p, start] = useTransition();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const toast = useToast();
  const router = useRouter();
  const done = (ok: boolean, msg: string, err?: string) => { if (ok) { toast({ tone: 'ok', title: msg }); setConfirm(null); after?.(); router.refresh(); } else toast({ tone: 'err', title: err ?? 'حدث خطأ' }); };
  return {
    p, confirm, setConfirm,
    stop: () => start(async () => { const r = await revokeQrAction(g.id, 'أُوقفت الدعوة'); done(r.ok, 'أُوقفت الدعوة', r.ok ? undefined : r.error); }),
    restart: () => start(async () => { const r = await generateQrAction(g.id); done(r.ok, 'تفعّلت الدعوة ببطاقة جديدة', r.ok ? undefined : r.error); if (r.ok) toast({ tone: 'ok', title: 'أرسل له البطاقة الجديدة', desc: 'البطاقة القديمة ما بتشتغل' }); }),
    archive: (v: boolean) => start(async () => { const r = await archiveGuestAction(g.id, v); done(r.ok, v ? 'أُرشفت الدعوة' : 'رجعت الدعوة', r.ok ? undefined : r.error); }),
    del: () => start(async () => { const r = await deleteGuestAction(g.id); if (r.ok) { toast({ tone: 'ok', title: `حُذف ${g.name}` }); setConfirm(null); router.push('/guests'); router.refresh(); } else done(false, '', r.error); }),
  };
}

function Confirms({ g, m }: { g: ManageGuest; m: ReturnType<typeof useManage> }) {
  return (
    <>
      <Modal open={m.confirm === 'stop'} onClose={() => m.setConfirm(null)} title={`إيقاف دعوة ${g.name}؟`} sub={g.code} icon={<Ban size={22} />} iconTone="err"
        footer={<><button className="btn btn-ghost" onClick={() => m.setConfirm(null)}>تراجع</button><button className="btn btn-danf" disabled={m.p} onClick={m.stop}>{m.p ? <Spinner /> : <><Ban size={17} />إيقاف الدعوة</>}</button></>}>
        <ul className="text-[14px] leading-8 text-ink-600 list-disc ps-5">
          <li>رمز الدخول ورابط البطاقة بيوقفوا فوراً، وإذا حاول يفوت فيه بيترفض.</li>
          <li>الضيف بيضل بالقائمة، وفيك ترجع تفعّل الدعوة بأي وقت، بس بتنبعت إله بطاقة جديدة.</li>
        </ul>
      </Modal>
      <Modal open={m.confirm === 'delete'} onClose={() => m.setConfirm(null)} title={`حذف ${g.name}؟`} sub={g.code} icon={<Trash2 size={22} />} iconTone="err"
        footer={g.attended > 0
          ? <><button className="btn btn-ghost" onClick={() => m.setConfirm(null)}>إغلاق</button>{!g.archived && <button className="btn btn-sec" disabled={m.p} onClick={() => m.archive(true)}><Archive size={17} />أرشفة بدلاً من الحذف</button>}</>
          : <><button className="btn btn-ghost" onClick={() => m.setConfirm(null)}>تراجع</button><button className="btn btn-danf" disabled={m.p} onClick={m.del}>{m.p ? <Spinner /> : <><Trash2 size={17} />حذف نهائي</>}</button></>}>
        {g.attended > 0
          ? <p className="text-[14px] leading-8 text-ink-600">دخل <b>{g.attended}</b> من هذه الدعوة، فما فينا نحذفها حتى تضل أرقام الحضور صحيحة. فيك <b>تأرشفها</b>: بتختفي من القوائم والدعوات، وبيضل حضورها محفوظ.</p>
          : <p className="text-[14px] leading-8 text-ink-600">رح ينحذف الضيف ورمز دعوته نهائياً، والرابط اللي انبعتله بيوقف. ما في تراجع.</p>}
      </Modal>
    </>
  );
}

/** Big, clear buttons for the guest page. */
export function GuestManagePanel({ g, can }: { g: ManageGuest; can: ManageCan }) {
  const m = useManage(g);
  return (
    <section className="card flex flex-col gap-3">
      <div className="card-h !mb-0"><h3>إدارة الدعوة</h3></div>
      <div className="grid grid-cols-2 gap-2.5">
        {can.edit && <Link href={`/guests/${g.id}/edit`} className="btn btn-sec justify-center"><Edit3 size={17} />تعديل المعلومات</Link>}
        {!g.archived && (g.hasActive
          ? can.revoke && <button className="btn btn-sec justify-center !text-err" onClick={() => m.setConfirm('stop')}><Ban size={17} />إيقاف الدعوة</button>
          : can.generate && <button className="btn btn-sec justify-center !text-ok" disabled={m.p} onClick={m.restart}>{m.p ? <Spinner /> : <PlayCircle size={17} />}تفعيل الدعوة</button>)}
        {can.archive && <button className="btn btn-ghost justify-center" disabled={m.p} onClick={() => m.archive(!g.archived)}>{g.archived ? <><ArchiveRestore size={17} />إرجاع من الأرشيف</> : <><Archive size={17} />أرشفة</>}</button>}
        {can.del && <button className="btn btn-ghost justify-center !text-err" onClick={() => m.setConfirm('delete')}><Trash2 size={17} />حذف الضيف</button>}
      </div>
      {!g.hasActive && !g.archived && <p className="hint text-[12.5px]">الدعوة موقوفة: أي محاولة دخول ببطاقتها بتترفض.</p>}
      <Confirms g={g} m={m} />
    </section>
  );
}

/** «⋯» on each row of the guest list: the same actions in a small sheet. */
export function GuestRowMenu({ g, can }: { g: ManageGuest; can: ManageCan }) {
  const [open, setOpen] = useState(false);
  const m = useManage(g, () => setOpen(false));
  const item = 'w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-[15px] hover:bg-ivory text-start';
  return (
    // stop clicks inside the sheet from reaching a surrounding row link
    <span onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <button type="button" className="ibtn !w-9 !h-9" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} aria-label={`خيارات ${g.name}`}><MoreHorizontal size={18} /></button>
      <Modal open={open && !m.confirm} onClose={() => setOpen(false)} title={g.name} sub={g.code} width={400}>
        <div className="flex flex-col -mx-2" onClick={(e) => e.stopPropagation()}>
          <Link href={`/guests/${g.id}`} className={item}><ExternalLink size={18} className="text-ink-500" />فتح صفحة الضيف</Link>
          {can.edit && <Link href={`/guests/${g.id}/edit`} className={item}><Edit3 size={18} className="text-gold-text" />تعديل المعلومات</Link>}
          {!g.archived && g.hasActive && can.revoke && <button className={`${item} text-err`} onClick={() => m.setConfirm('stop')}><Ban size={18} />إيقاف الدعوة</button>}
          {!g.archived && !g.hasActive && can.generate && <button className={`${item} text-ok`} disabled={m.p} onClick={m.restart}><PlayCircle size={18} />تفعيل الدعوة</button>}
          {can.archive && <button className={item} disabled={m.p} onClick={() => m.archive(!g.archived)}>{g.archived ? <><ArchiveRestore size={18} className="text-ink-500" />إرجاع من الأرشيف</> : <><Archive size={18} className="text-ink-500" />أرشفة</>}</button>}
          {can.del && <button className={`${item} text-err`} onClick={() => m.setConfirm('delete')}><Trash2 size={18} />حذف الضيف</button>}
        </div>
      </Modal>
      <Confirms g={g} m={m} />
    </span>
  );
}
