import type { CardDesign, ThemeId } from './theme';
/** Invitation helpers shared by server pages and client components (no secrets here). */

export interface CardData {
  monogram: string;
  groom: string;
  bride: string;
  date: string; // already formatted, e.g. "الخميس، 24 كانون الأول 2026"
  time: string; // e.g. "7:00 مساءً"
  venue: string;
  note: string;
  guestName: string;
  allowed: number;
  code: string;
  payload: string; // WG1:<token>
  /** uploaded image (same-origin URL) shown instead of the monogram */
  image?: string | null;
  imageShape?: 'contain' | 'circle';
  theme?: ThemeId;
  design?: CardDesign;
}

/** What the WhatsApp link-preview image shows; when this changes the image is redrawn. */
export type PreviewInputs = Pick<CardData, 'monogram' | 'groom' | 'bride' | 'date' | 'time' | 'venue' | 'image' | 'imageShape' | 'theme' | 'design'>;
export function previewSig(p: PreviewInputs): string {
  return JSON.stringify([p.monogram, p.groom, p.bride, p.date, p.time, p.venue, p.image ?? '', p.imageShape ?? '', p.theme ?? '', p.design ?? '', 3]);
}

export function cardImageUrl(ver: number): string | null {
  return ver ? `/api/card-image?v=${ver}` : null;
}

/** "شخص واحد", "شخصان", "3 أشخاص", "11 شخصاً" */
export function personsAr(n: number): string {
  if (n === 1) return 'شخص واحد';
  if (n === 2) return 'شخصان';
  if (n >= 3 && n <= 10) return `${n} أشخاص`;
  return `${n} شخصاً`;
}

/** "19:30" → "7:30 مساءً" */
export function time12(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h)) return hhmm;
  const pm = h >= 12;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m || 0).padStart(2, '0')} ${pm ? 'مساءً' : 'صباحاً'}`;
}

export const PLACEHOLDERS = ['{الاسم}', '{العروسين}', '{التاريخ}', '{الوقت}', '{القاعة}', '{ملاحظة}', '{العدد}', '{الرابط}'] as const;

/** Fills the template; a line whose placeholders are all empty (e.g. no venue yet) is dropped. */
export function fillMessage(template: string, v: { name: string; couple: string; date: string; time: string; venue: string; note: string; count: string; link: string }): string {
  const map: Record<string, string> = {
    '{الاسم}': v.name, '{العروسين}': v.couple, '{التاريخ}': v.date, '{الوقت}': v.time,
    '{القاعة}': v.venue, '{ملاحظة}': v.note, '{العدد}': v.count, '{الرابط}': v.link,
  };
  const out: string[] = [];
  for (const line of template.split('\n')) {
    const found = PLACEHOLDERS.filter((p) => line.includes(p));
    if (found.length && found.every((p) => !map[p])) continue;
    out.push(PLACEHOLDERS.reduce((s, p) => s.split(p).join(map[p]), line));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** wa.me link; without a phone WhatsApp asks which chat to send to. */
export function waLink(normalizedPhone: string, text: string): string {
  const digits = normalizedPhone.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function inviteUrl(base: string, token: string): string {
  return `${base.replace(/\/$/, '')}/i/${token}`;
}

/** file-name safe: letters of any language, digits, spaces, . _ - */
export function safeFileName(s: string): string {
  return s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'invitation';
}
