'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { markSentAction } from '@/lib/actions';
import { fillMessage, inviteUrl, personsAr, safeFileName, waLink, type CardData } from '@/lib/invite';
import { downloadBlob, renderCard, shareCard } from '@/components/invite-card';
import { useToast } from '@/components/client';
import type { CardDesign, ThemeId } from '@/lib/theme';

/** Wedding details + message templates, as the server prepares them for the browser. */
export type InviteEvent = {
  monogram: string; groom: string; bride: string; date: string; time: string; venue: string; note: string;
  template: string; reminder: string; thanks: string;
  image: string | null; imageShape: 'contain' | 'circle'; theme: ThemeId; design: CardDesign;
};
export type SendKind = 'invite' | 'reminder' | 'thanks';
export type SendTarget = { id: string; code: string; name: string; normalizedPhone: string; allowed: number; token: string | null };

/** Send by WhatsApp, share/save the card image, copy the message — the same everywhere in the app. */
export function useInviteSender(event: InviteEvent, base: string, kind: SendKind = 'invite') {
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const card = (t: SendTarget): CardData => ({ ...event, guestName: t.name, allowed: t.allowed, code: t.code, payload: `WG1:${t.token}` });
  const message = (t: SendTarget) => fillMessage(kind === 'reminder' ? event.reminder : kind === 'thanks' ? event.thanks : event.template, {
    name: t.name, couple: `${event.groom} و${event.bride}`, date: event.date, time: event.time, venue: event.venue,
    note: event.note, count: personsAr(t.allowed), link: kind === 'thanks' || !t.token ? base : inviteUrl(base, t.token),
  });
  const fileName = (t: SendTarget) => `${safeFileName(`${t.code} ${t.name}`)}.png`;
  const mark = (t: SendTarget, sent = true) => start(async () => { await markSentAction(t.id, kind, sent); router.refresh(); });
  return {
    busy, card, message, fileName, mark,
    sendWa(t: SendTarget, alreadySent = false) {
      window.open(waLink(t.normalizedPhone, message(t)), '_blank', 'noopener');
      if (!alreadySent) mark(t, true);
    },
    async shareImage(t: SendTarget, alreadySent = false) {
      setBusy(t.id);
      try {
        const blob = await renderCard(card(t));
        const res = await shareCard(blob, fileName(t), message(t));
        if (res === 'shared') { if (!alreadySent) mark(t, true); }
        else if (res === 'unsupported') { downloadBlob(blob, fileName(t)); toast({ tone: 'ok', title: 'نُزّلت البطاقة', desc: 'هذا الجهاز لا يدعم المشاركة المباشرة. أرفق الصورة في واتساب يدوياً.' }); }
      } finally { setBusy(null); }
    },
    async saveImage(t: SendTarget) {
      setBusy(t.id);
      try { downloadBlob(await renderCard(card(t)), fileName(t)); } finally { setBusy(null); }
    },
    async copyMsg(t: SendTarget) {
      await navigator.clipboard.writeText(message(t));
      toast({ tone: 'ok', title: 'نُسخت الرسالة' });
    },
  };
}
