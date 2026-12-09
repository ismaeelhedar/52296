import type { Locale } from './types';

const dict = {
  appName: { ar: 'لوحة إدارة الضيوف', en: 'Guest management' },
  search: { ar: 'ابحث عن ضيف، هاتف، أو رمز دعوة', en: 'Search guests, phone or invitation code' },
  live: { ar: 'مباشر', en: 'Live' },
  eventLive: { ar: 'الحفل جارٍ الآن', en: 'Event is live' },
  logout: { ar: 'تسجيل الخروج', en: 'Sign out' },
  otherLang: { ar: 'English', en: 'العربية' },
  dashboard: { ar: 'لوحة التحكم', en: 'Dashboard' },
  goodEvening: { ar: 'مساء الخير يا', en: 'Good evening,' },
  invitations: { ar: 'سجلات الدعوات', en: 'Invitations' },
  allowed: { ar: 'المسموح لهم', en: 'Allowed guests' },
  checkedIn: { ar: 'حضروا فعلياً', en: 'Checked in' },
  remaining: { ar: 'المتبقّون', en: 'Remaining' },
  attendance: { ar: 'نسبة الحضور', en: 'Attendance' },
  arrivals: { ar: 'الدخول عبر الوقت', en: 'Arrivals over time' },
  progress: { ar: 'تقدّم الحضور', en: 'Attendance progress' },
  qrStatus: { ar: 'حالة رموز QR', en: 'QR status' },
  byCategory: { ar: 'الحضور حسب الفئة', en: 'By category' },
  staff: { ar: 'موظفو الاستقبال', en: 'Reception staff' },
  activity: { ar: 'النشاط المباشر', en: 'Live activity' },
  fullLog: { ar: 'عرض السجل الكامل', en: 'View full log' },
  online: { ar: 'متصلون', en: 'online' },
  perInvitation: { ar: 'كل دعوة قد تشمل عدة أشخاص', en: 'Per invitation record' },
  sumAllowed: { ar: 'مجموع الأعداد المسموحة', en: 'Sum of allowed counts' },
  inLast15: { ar: 'خلال آخر 15 دقيقة', en: 'in the last 15 min' },
  notArrived: { ar: 'دعوة لم يصل منها أحد', en: 'invitations not arrived' },
} as const;

export type DictKey = keyof typeof dict;
export function t(locale: Locale, key: DictKey): string {
  return dict[key][locale];
}
export const dirOf = (l: Locale) => (l === 'ar' ? 'rtl' : 'ltr');
