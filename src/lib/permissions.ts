/**
 * Permission registry — the single source of truth for every permission key.
 * Must stay identical to supabase/migrations/0002_seed.sql.
 */
export const MODULES = [
  { key: 'guests', ar: 'الضيوف', en: 'Guests', std: ['view', 'create', 'edit', 'delete', 'export'], special: ['archive', 'search'] },
  { key: 'categories', ar: 'فئات الضيوف', en: 'Categories', std: ['view', 'create', 'edit', 'delete'], special: [] },
  { key: 'qr', ar: 'رموز QR', en: 'QR codes', std: ['view', 'generate', 'regenerate', 'revoke', 'export'], special: ['download'] },
  { key: 'checkin', ar: 'تسجيل الدخول', en: 'Check-in', std: ['view'], special: ['scan', 'confirm', 'manual', 'undo', 'override'] },
  { key: 'attendance', ar: 'سجلات الحضور', en: 'Attendance', std: ['view', 'edit', 'delete', 'export'], special: ['correct'] },
  { key: 'staff', ar: 'الموظفون', en: 'Staff', std: ['view', 'create', 'edit'], special: ['deactivate', 'revoke_sessions'] },
  { key: 'roles', ar: 'الأدوار', en: 'Roles', std: ['view', 'create', 'edit', 'delete'], special: ['assign_permissions'] },
  { key: 'reports', ar: 'التقارير', en: 'Reports', std: ['view', 'export'], special: [] },
  { key: 'activity', ar: 'سجل النشاط', en: 'Activity log', std: ['view', 'export'], special: [] },
  { key: 'settings', ar: 'الإعدادات', en: 'Settings', std: ['view', 'edit'], special: [] },
  { key: 'profile', ar: 'الملف الشخصي', en: 'Profile', std: ['view', 'edit'], special: [] },
] as const;

/** Column mapping for the matrix: generate→create, regenerate→edit, revoke→delete for QR */
export const MATRIX_COLS = [
  { col: 'view', ar: 'عرض', en: 'View', aliases: ['view'] },
  { col: 'create', ar: 'إنشاء', en: 'Create', aliases: ['create', 'generate'] },
  { col: 'edit', ar: 'تعديل', en: 'Edit', aliases: ['edit', 'regenerate'] },
  { col: 'delete', ar: 'حذف / إلغاء', en: 'Delete / Revoke', aliases: ['delete', 'revoke'] },
  { col: 'export', ar: 'تصدير', en: 'Export', aliases: ['export'] },
] as const;

export const SPECIAL_LABELS: Record<string, { ar: string; en: string }> = {
  archive: { ar: 'أرشفة', en: 'Archive' }, search: { ar: 'بحث', en: 'Search' }, download: { ar: 'تنزيل', en: 'Download' },
  scan: { ar: 'مسح', en: 'Scan' }, confirm: { ar: 'تأكيد', en: 'Confirm' }, manual: { ar: 'يدوي', en: 'Manual' },
  undo: { ar: 'تراجع', en: 'Undo' }, override: { ar: 'تجاوز', en: 'Override' }, correct: { ar: 'تصحيح', en: 'Correct' },
  deactivate: { ar: 'إيقاف', en: 'Deactivate' }, revoke_sessions: { ar: 'إنهاء الجلسات', en: 'Revoke sessions' },
  assign_permissions: { ar: 'منح صلاحيات', en: 'Assign permissions' },
};

export const ALL_PERMISSIONS: string[] = MODULES.flatMap((m) => [...m.std, ...m.special].map((a) => `${m.key}.${a}`));

/** Navigation is generated from this config and the user's permissions — never per role. */
/** main: shown at the top of the sidebar; the rest goes under «المزيد» when the menu is long */
export type NavItem = { href: string; icon: string; ar: string; en: string; anyOf: string[]; countKey?: string; main?: boolean };
export type NavGroup = { ar: string; en: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { ar: 'نظرة عامة', en: 'Overview', items: [{ href: '/dashboard', icon: 'LayoutGrid', ar: 'لوحة التحكم', en: 'Dashboard', anyOf: ['reports.view', 'attendance.view', 'guests.view'], main: true }] },
  {
    ar: 'إدارة الضيوف', en: 'Guest management', items: [
      { href: '/guests', icon: 'Users', ar: 'الضيوف', en: 'Guests', anyOf: ['guests.view'], countKey: 'guests', main: true },
      { href: '/guests/new', icon: 'UserPlus', ar: 'إضافة ضيف', en: 'Add guest', anyOf: ['guests.create'] },
      { href: '/guests/categories', icon: 'Folder', ar: 'فئات الضيوف', en: 'Categories', anyOf: ['categories.view'], countKey: 'categories' },
    ],
  },
  {
    ar: 'رموز QR', en: 'QR codes', items: [
      { href: '/qr-codes', icon: 'QrCode', ar: 'كل الرموز', en: 'All QR codes', anyOf: ['qr.view'] },
      { href: '/qr-codes?filter=none', icon: 'Sparkles', ar: 'توليد رموز', en: 'Generate QR', anyOf: ['qr.generate'], countKey: 'noQr' },
      { href: '/invitations', icon: 'Send', ar: 'إرسال الدعوات', en: 'Send invitations', anyOf: ['qr.download'], main: true },
    ],
  },
  {
    ar: 'الاستقبال', en: 'Reception', items: [
      { href: '/check-in', icon: 'ScanLine', ar: 'ماسح الدخول', en: 'Check-in scanner', anyOf: ['checkin.scan'], main: true },
      { href: '/check-in/manual', icon: 'Search', ar: 'بحث يدوي', en: 'Manual search', anyOf: ['checkin.manual'] },
      { href: '/attendance', icon: 'SquareCheckBig', ar: 'سجلات الحضور', en: 'Attendance', anyOf: ['attendance.view'], main: true },
      { href: '/print/guests', icon: 'Printer', ar: 'قائمة الباب للطباعة', en: 'Printable door list', anyOf: ['guests.view'] },
    ],
  },
  {
    ar: 'الإدارة', en: 'Administration', items: [
      { href: '/staff', icon: 'UserRound', ar: 'الموظفون', en: 'Staff', anyOf: ['staff.view'], countKey: 'staff', main: true },
      { href: '/roles', icon: 'Shield', ar: 'الأدوار والصلاحيات', en: 'Roles & permissions', anyOf: ['roles.view'] },
    ],
  },
  {
    ar: 'التحليلات', en: 'Analytics', items: [
      { href: '/reports', icon: 'ChartColumn', ar: 'التقارير', en: 'Reports', anyOf: ['reports.view'] },
      { href: '/activity-log', icon: 'History', ar: 'سجل النشاط', en: 'Activity log', anyOf: ['activity.view'] },
    ],
  },
  {
    ar: 'النظام', en: 'System', items: [
      { href: '/settings', icon: 'Settings', ar: 'الإعدادات', en: 'Settings', anyOf: ['settings.view'], main: true },
      { href: '/profile', icon: 'CircleUser', ar: 'ملفي الشخصي', en: 'My profile', anyOf: ['profile.view'] },
    ],
  },
];

export function navFor(perms: Set<string>): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => i.anyOf.some((p) => perms.has(p))) })).filter((g) => g.items.length > 0);
}

export function firstAllowedPath(perms: Set<string>): string {
  for (const g of NAV) for (const i of g.items) if (i.anyOf.some((p) => perms.has(p))) return i.href.split('?')[0];
  return '/profile';
}

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  reception_staff: ['checkin.view', 'checkin.scan', 'checkin.confirm', 'checkin.manual', 'guests.search', 'profile.view', 'profile.edit'],
  reception_manager: ['checkin.view', 'checkin.scan', 'checkin.confirm', 'checkin.manual', 'checkin.undo', 'checkin.override', 'guests.search',
    'attendance.view', 'attendance.correct', 'attendance.export', 'staff.view', 'reports.view', 'profile.view', 'profile.edit'],
  viewer: ['attendance.view', 'reports.view', 'profile.view', 'profile.edit'],
};
DEFAULT_ROLE_PERMISSIONS.administrator = ALL_PERMISSIONS.filter(
  (p) => !p.startsWith('roles.') && !['staff.deactivate', 'staff.revoke_sessions', 'settings.edit', 'checkin.override'].includes(p),
);
