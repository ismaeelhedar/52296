import type { DisplayQrStatus, Locale } from './types';

export const TZ = 'Asia/Damascus';

export function fmtTime(iso: string, locale: Locale = 'ar') {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso));
}
export function fmtDate(iso: string, locale: Locale = 'ar') {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', { timeZone: TZ, day: 'numeric', month: 'long' }).format(new Date(iso));
}
export function fmtDateTime(iso: string, locale: Locale = 'ar') {
  return `${fmtDate(iso, locale)} · ${fmtTime(iso, locale)}`;
}
export function fmtFullDate(isoDate: string, locale: Locale = 'ar') {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }).format(new Date(isoDate + 'T12:00:00'));
}
export function relTime(iso: string | null) {
  if (!iso) return '—';
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'الآن';
  if (m < 60) return `قبل ${m} دقيقة`;
  const h = Math.round(m / 60);
  if (h < 24) return `قبل ${h} ساعة`;
  return `قبل ${Math.round(h / 24)} يوم`;
}

export const QR_LABEL: Record<DisplayQrStatus, { ar: string; en: string; cls: string }> = {
  none: { ar: 'غير مولَّد', en: 'Not generated', cls: 'b-mu' },
  active: { ar: 'فعّال', en: 'Active', cls: 'b-in' },
  partial: { ar: 'مستخدم جزئياً', en: 'Partially used', cls: 'b-wa' },
  used: { ar: 'مستخدم بالكامل', en: 'Fully used', cls: 'b-ok' },
  revoked: { ar: 'ملغى', en: 'Revoked', cls: 'b-er' },
  expired: { ar: 'منتهي', en: 'Expired', cls: 'b-dk' },
};

export const METHOD_LABEL: Record<string, string> = { qr: 'QR', manual: 'يدوي', override: 'تجاوز', correction: 'تصحيح' };

export const AVATAR_TINTS = [['#EFE4CC', '#5E4720'], ['#E3E7F0', '#222B42'], ['#E5F2EA', '#1A6641'], ['#F6E3E1', '#8E2E2E'], ['#EEE8F6', '#4B3B73']];
export function tintFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}
export function initial(name: string) {
  return name.replace(/^(عائلة|د\.|م\.|أ\.)\s*/, '').trim().charAt(0) || '؟';
}
