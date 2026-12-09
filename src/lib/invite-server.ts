import 'server-only';
import { headers } from 'next/headers';
import type { Settings } from './types';
import { fmtFullDate } from './format';
import { cardImageUrl, time12 } from './invite';
import type { InviteEvent } from '@/components/invite-actions';

/** The site's own address, as the visitor reached it (links inside WhatsApp messages). */
export async function siteBase() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

export function inviteEvent(s: Settings): InviteEvent {
  return {
    monogram: s.monogram, groom: s.groomName.split(' ')[0], bride: s.brideName.split(' ')[0],
    date: fmtFullDate(s.date), time: time12(s.time), venue: s.venueName, note: s.cardNote,
    template: s.inviteMessage, reminder: s.reminderMessage, thanks: s.thanksMessage,
    image: cardImageUrl(s.cardImageVer), imageShape: s.cardImageShape, theme: s.theme, design: s.cardDesign,
  };
}
