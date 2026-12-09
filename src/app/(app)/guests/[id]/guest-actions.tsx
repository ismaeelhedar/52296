'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Edit3, ImageDown, MessageCircle, ScanLine, Share2, Undo2 } from 'lucide-react';
import { useInviteSender, type InviteEvent, type SendTarget } from '@/components/invite-actions';
import { renderCard } from '@/components/invite-card';
import { Spinner } from '@/components/client';

/** The guest page's main buttons: everything you do for one guest, in one row (two columns on a phone). */
export function GuestActions({ target, event, base, invitedAt, remindedAt, can }: {
  target: SendTarget; event: InviteEvent; base: string; invitedAt: string | null; remindedAt: string | null;
  can: { send: boolean; checkin: boolean; edit: boolean };
}) {
  const invite = useInviteSender(event, base, 'invite');
  const remind = useInviteSender(event, base, 'reminder');
  const ready = can.send && !!target.token;
  const big = 'btn btn-lg !h-[52px] !rounded-2xl w-full justify-center';
  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {ready && <button className={`${big} !text-white`} style={{ background: '#1F9D5C' }} onClick={() => invite.sendWa(target, !!invitedAt)}><MessageCircle size={19} />{invitedAt ? 'إرسال مرة ثانية' : 'إرسال واتساب'}</button>}
        {ready && <button className={`${big} btn-sec`} disabled={invite.busy === target.id} onClick={() => invite.shareImage(target, !!invitedAt)}>{invite.busy === target.id ? <Spinner /> : <Share2 size={19} />}مشاركة البطاقة</button>}
        {can.checkin && <Link href={`/check-in/manual?q=${encodeURIComponent(target.code)}`} className={`${big} btn-pri`}><ScanLine size={19} />تسجيل دخول</Link>}
        {can.edit && <Link href={`/guests/${target.id}/edit`} className={`${big} btn-sec`}><Edit3 size={19} />تعديل</Link>}
      </div>
      {ready && (
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className={`badge ${invitedAt ? 'b-ok' : 'b-gd'}`}><i />{invitedAt ? 'الدعوة أُرسلت' : 'الدعوة لم تُرسل'}</span>
          <button className="text-ink-500 underline-offset-2 hover:underline inline-flex items-center gap-1" onClick={() => invite.mark(target, !invitedAt)}>{invitedAt ? <><Undo2 size={13} />إلغاء العلامة</> : <><Check size={13} />تعليم كمُرسلة</>}</button>
          <span className="text-line-2">|</span>
          <span className={`badge ${remindedAt ? 'b-ok' : 'b-mu'}`}><i />{remindedAt ? 'التذكير أُرسل' : 'لا تذكير بعد'}</span>
          {!remindedAt && <button className="text-[#1F9D5C] font-semibold inline-flex items-center gap-1" onClick={() => remind.sendWa(target)}><MessageCircle size={13} />إرسال تذكير</button>}
          <button className="ms-auto text-ink-500 inline-flex items-center gap-1" onClick={() => invite.saveImage(target)}><ImageDown size={14} />حفظ البطاقة</button>
        </div>
      )}
    </div>
  );
}

/** Small live picture of the guest's actual invitation card. */
export function CardThumb({ target, event }: { target: SendTarget; event: InviteEvent }) {
  const [url, setUrl] = useState<string | null>(null);
  const sender = useInviteSender(event, '', 'invite');
  useEffect(() => {
    let u: string | null = null;
    renderCard(sender.card(target)).then((b) => { u = URL.createObjectURL(b); setUrl(u); }).catch(() => null);
    return () => { if (u) URL.revokeObjectURL(u); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.token, target.name, target.allowed]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={`بطاقة ${target.name}`} className="w-[190px] rounded-xl shadow-[0_10px_30px_-16px_rgba(0,0,0,0.5)]" /> : <div className="w-[190px] h-[292px] rounded-xl sk" />;
}
