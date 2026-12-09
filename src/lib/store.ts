import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { cache } from 'react';
import postgres from 'postgres';
import type { Activity, Category, Guest, QrCode, QrEvent, Role, Settings, Tx, User } from './types';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from './permissions';
import { setTokenSecret, uuid } from './tokens';

/**
 * STORE
 * -----
 * All data lives in one Store object. Every business rule (capacity, idempotency, statuses, audit)
 * lives in lib/services.ts.
 *
 * - With DATABASE_URL (or POSTGRES_URL) set, the Store is saved in Postgres (table wedding_app_state).
 *   Every write runs inside mutate(): one transaction that locks the row (SELECT ... FOR UPDATE),
 *   applies the change and saves it, so two phones at the door can never double-count a guest.
 * - Without it (local development), the Store lives in memory and resets on restart.
 */
export interface Store {
  roles: Role[];
  users: User[];
  categories: Category[];
  guests: Guest[];
  qr: QrCode[];
  qrEvents: QrEvent[];
  tx: Tx[];
  activity: Activity[];
  settings: Settings;
  seq: { guest: number; tx: number };
  idem: Map<string, string>;
  /** password hashes + session version per user id. Never sent to the browser. */
  auth: Record<string, { hash: string; ver: number }>;
  /** random per-installation secret for QR hashes and session cookies */
  secret: string;
}

function seed(): Store {
  const now = new Date().toISOString();

  const roles: Role[] = [
    { id: 'owner', nameAr: 'المالك', nameEn: 'Owner', description: 'وصول كامل لكل شيء · محمي', color: '#141B2D', isOwner: true, isSystem: true, archived: false, permissions: [...ALL_PERMISSIONS] },
    { id: 'administrator', nameAr: 'مسؤول', nameEn: 'Administrator', description: 'إدارة الضيوف والرموز والتقارير', color: '#6F84A8', isOwner: false, isSystem: true, archived: false, permissions: DEFAULT_ROLE_PERMISSIONS.administrator },
    { id: 'reception_manager', nameAr: 'مدير الاستقبال', nameEn: 'Reception manager', description: 'إشراف وتصحيح وتقارير الحضور', color: '#C8A96A', isOwner: false, isSystem: true, archived: false, permissions: DEFAULT_ROLE_PERMISSIONS.reception_manager },
    { id: 'reception_staff', nameAr: 'موظف استقبال', nameEn: 'Reception staff', description: 'الماسح والبحث اليدوي فقط', color: '#7E9C86', isOwner: false, isSystem: true, archived: false, permissions: DEFAULT_ROLE_PERMISSIONS.reception_staff },
    { id: 'viewer', nameAr: 'مشاهد', nameEn: 'Viewer', description: 'قراءة التقارير والحضور', color: '#B9A27A', isOwner: false, isSystem: true, archived: false, permissions: DEFAULT_ROLE_PERMISSIONS.viewer },
  ];

  // a fresh start: only the owner account exists; staff are added from /staff/new
  const users: User[] = [
    { id: 'u-owner', fullName: 'اسماعيل', username: 'ismaeel', email: 'ismaeel@wedding.local', phone: '', roleId: 'owner', status: 'active', entrance: '—', locale: 'ar', notes: '', createdAt: now, lastActiveAt: now, online: true },
  ];

  // default categories (editable from /guests/categories)
  const categories: Category[] = [
    { id: 'c-family', nameAr: 'العائلة', nameEn: 'Family', color: '#141B2D', sort: 1, archived: false },
    { id: 'c-relatives', nameAr: 'الأقارب', nameEn: 'Relatives', color: '#C8A96A', sort: 2, archived: false },
    { id: 'c-friends', nameAr: 'الأصدقاء', nameEn: 'Friends', color: '#7E9C86', sort: 3, archived: false },
    { id: 'c-work', nameAr: 'زملاء العمل', nameEn: 'Colleagues', color: '#6F84A8', sort: 4, archived: false },
    { id: 'c-vip', nameAr: 'ضيوف مميزون', nameEn: 'VIP guests', color: '#C48A86', sort: 5, archived: false },
    { id: 'c-other', nameAr: 'أخرى', nameEn: 'Other', color: '#B9A27A', sort: 6, archived: false },
  ];

  const settings: Settings = {
    weddingName: 'زفاف اسماعيل وغالية', groomName: 'اسماعيل', brideName: 'غالية', monogram: 'ا&غ',
    date: now.slice(0, 10), time: '19:00', timezone: 'Asia/Damascus', venueName: '', venueAddress: '',
    defaultLocale: 'ar', partialAttendance: true, manualSearch: true, autoReturn: true, autoReturnSeconds: 4, haptics: true, overridePolicy: true,
    recentCount: 5, maxAllowed: 10, qrExpiry: false, qrExpiresAt: null, duplicateBehaviour: 'warn',
    ...SETTINGS_DEFAULTS,
  };

  // no guests, codes, attendance or activity yet
  return { roles, users, categories, guests: [], qr: [], qrEvents: [], tx: [], activity: [], settings, seq: { guest: 0, tx: 1000 }, idem: new Map(), auth: {}, secret: randomBytes(32).toString('base64url') };
}

export const DEFAULT_INVITE_MESSAGE = `مرحباً {الاسم} 🌸
يسعدنا دعوتكم لحضور حفل زفاف {العروسين}
📅 {التاريخ} · الساعة {الوقت}
📍 {القاعة}
{ملاحظة}

بطاقة الدخول ({العدد}):
{الرابط}

يرجى إبراز الرمز عند الباب.`;
export const DEFAULT_REMINDER_MESSAGE = `أهلاً {الاسم} 🌸
حبّينا نذكّركم إنو نحنا بانتظاركم بحفل زفاف {العروسين} 🤍
📅 {التاريخ} · الساعة {الوقت}
📍 {القاعة}
وجودكم بيكمّل فرحتنا، وما تنسوا بطاقة الدخول:
{الرابط}`;
export const DEFAULT_THANKS_MESSAGE = `شكراً من القلب {الاسم} 🤍
وجودكم بحفل زفاف {العروسين} كمّل فرحتنا، وما رح ننسى مشاركتكم إلنا هالليلة.
مع كل المحبة`;
export const SETTINGS_DEFAULTS = { cardNote: 'الحفل خاص بالسيدات', inviteMessage: DEFAULT_INVITE_MESSAGE, reminderMessage: DEFAULT_REMINDER_MESSAGE, thanksMessage: DEFAULT_THANKS_MESSAGE, cardImageVer: 0, cardImageShape: 'contain' as 'contain' | 'circle', ogImageVer: 0, ogSig: '', theme: 'navy' as Settings['theme'], cardDesign: 'classic' as Settings['cardDesign'], appIconVer: 0, rehearsalDone: false, onboardingHidden: false,
  landing: {
    enabled: true, welcome: 'بكل الحب، نتشرّف بدعوتكم لمشاركتنا فرحتنا', story: '', schedule: '', notes: '',
    closing: 'وجودكم بيكمّل فرحتنا 🤍', showVenue: false, mapUrl: '', showCountdown: true, heroVer: 0, gallery: [] as number[],
    envelope: true, musicVer: 0, musicName: '', musicAuto: true,
  } as Settings['landing'],
};

// ------------------------------------------------------------------ storage
const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
/** true when data is saved in Postgres; false = in-memory (local development only) */
export const persistent = !!DB_URL;
/**
 * On Vercel every request can land on a different server, each with its own memory:
 * without a database, data and sign-ins would vanish at random and anyone could reach
 * the first-run owner setup. So on Vercel the app refuses to run until a database is connected.
 */
export const databaseMissing = !persistent && process.env.VERCEL === '1';
class DatabaseMissingError extends Error {
  constructor() { super('DATABASE_URL is not set: connect a Postgres database (Vercel → Storage → Neon) and redeploy'); }
}

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __weddingStore?: Store; __weddingSql?: Sql; __weddingReady?: Promise<void>; __weddingAssets?: Map<string, { mime: string; data: Buffer }> };
const als = new AsyncLocalStorage<Store>();

function sql(): Sql {
  if (!g.__weddingSql) {
    const u = new URL(DB_URL);
    const local = ['localhost', '127.0.0.1', '::1'].includes(u.hostname) || u.searchParams.get('sslmode') === 'disable';
    u.search = ''; // providers add extra params (pgbouncer, supa=...) that the driver would forward to the server
    g.__weddingSql = postgres(u.toString(), { ssl: local ? false : 'require', prepare: false, max: 3, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
  }
  return g.__weddingSql;
}

function serialize(s: Store): string {
  return JSON.stringify({ ...s, idem: Object.fromEntries(s.idem) });
}
function revive(raw: string): Store {
  let parsed: unknown = JSON.parse(raw);
  if (typeof parsed === 'string') parsed = JSON.parse(parsed); // tolerate a double-encoded value
  const o = parsed as Omit<Store, 'idem'> & { idem?: Record<string, string> };
  const s = { ...o, idem: new Map(Object.entries(o.idem ?? {})), auth: o.auth ?? {} } as Store;
  s.settings = { ...SETTINGS_DEFAULTS, ...s.settings, landing: { ...SETTINGS_DEFAULTS.landing, ...(s.settings?.landing ?? {}) } }; // fields added in later versions
  setTokenSecret(s.secret);
  return s;
}

function ready(): Promise<void> {
  g.__weddingReady ??= (async () => {
    const db = sql();
    await db`create table if not exists wedding_app_state (id int primary key, data jsonb not null, version bigint not null default 1, updated_at timestamptz not null default now())`;
    await db`create table if not exists wedding_app_assets (key text primary key, mime text not null, data bytea not null, updated_at timestamptz not null default now())`;
    await db`insert into wedding_app_state (id, data) values (1, ${serialize(seed())}::text::jsonb) on conflict (id) do nothing`;
  })().catch((e) => { g.__weddingReady = undefined; throw e; });
  return g.__weddingReady;
}

function memory(): Store {
  if (databaseMissing) throw new DatabaseMissingError();
  if (!g.__weddingStore) g.__weddingStore = seed();
  setTokenSecret(g.__weddingStore.secret);
  return g.__weddingStore;
}

async function readSnapshot(): Promise<Store> {
  await ready();
  const [row] = await sql()`select data::text as data from wedding_app_state where id = 1`;
  return revive(row.data as string);
}

/** one snapshot per page render (React request cache) */
const holder = cache(() => ({ p: null as Promise<Store> | null, store: null as Store | null }));

/** Load the data for this request. Pages get it through getSession(); call it directly elsewhere. */
export async function loadStore(): Promise<Store> {
  const inTx = als.getStore();
  if (inTx) return inTx;
  if (!persistent) return memory();
  const h = holder();
  h.p ??= readSnapshot().then((s) => (h.store = s));
  return h.p;
}

/** Synchronous access to the current request's data (after loadStore / inside mutate). */
export function db(): Store {
  const inTx = als.getStore();
  if (inTx) return inTx;
  if (!persistent) return memory();
  const h = holder();
  if (h.store) return h.store;
  throw new Error('Store not loaded: call await loadStore() first');
}

const isRedirect = (e: unknown) => typeof e === 'object' && e !== null && String((e as { digest?: string }).digest ?? '').startsWith('NEXT_REDIRECT');

/**
 * Run a change atomically. The row is locked for the whole function, so concurrent
 * writes from several phones are applied one after another. If fn throws, nothing is saved.
 */
export async function mutate<T>(fn: () => Promise<T> | T): Promise<T> {
  if (!persistent) return als.run(memory(), async () => fn());
  await ready();
  let result!: T;
  let redirectError: unknown = null;
  await sql().begin(async (tx) => {
    const [row] = await tx`select data::text as data from wedding_app_state where id = 1 for update`;
    const before = row.data as string;
    const store = revive(before);
    try {
      result = await als.run(store, async () => fn());
    } catch (e) {
      if (!isRedirect(e)) throw e; // rollback
      redirectError = e; // redirect() after a successful change: save, then redirect
    }
    const after = serialize(store);
    if (after !== before) await tx`update wedding_app_state set data = ${after}::text::jsonb, version = version + 1, updated_at = now() where id = 1`;
  });
  if (redirectError) throw redirectError;
  return result;
}

export function logActivity(actorId: string, action: string, module: string, entity: string, entityId: string, meta: Record<string, unknown> = {}) {
  // never store passwords or plaintext tokens here
  db().activity.unshift({ id: uuid(), actorId, action, module, entity, entityId, meta, at: new Date().toISOString() });
}

// ------------------------------------------------------------------ files (card image)
// Kept out of the main record so every save stays small.
export async function getAsset(key: string): Promise<{ mime: string; data: Buffer } | null> {
  if (databaseMissing) throw new DatabaseMissingError();
  if (!persistent) return g.__weddingAssets?.get(key) ?? null;
  await ready();
  const [row] = await sql()`select mime, data from wedding_app_assets where key = ${key}`;
  return row ? { mime: row.mime as string, data: Buffer.from(row.data as Uint8Array) } : null;
}

export async function setAsset(key: string, value: { mime: string; data: Buffer } | null): Promise<void> {
  if (databaseMissing) throw new DatabaseMissingError();
  if (!persistent) {
    g.__weddingAssets ??= new Map();
    if (value) g.__weddingAssets.set(key, value); else g.__weddingAssets.delete(key);
    return;
  }
  await ready();
  if (!value) { await sql()`delete from wedding_app_assets where key = ${key}`; return; }
  await sql()`insert into wedding_app_assets (key, mime, data) values (${key}, ${value.mime}, ${value.data})
    on conflict (key) do update set mime = excluded.mime, data = excluded.data, updated_at = now()`;
}

// ------------------------------------------------------------------ backup
export const BACKUP_APP = 'wedding-dashboard';

/** Everything needed to rebuild the installation: data, secret, password hashes, card image. Keep the file private. */
export async function exportBackup(s: Store) {
  const img = await getAsset('card-image');
  return {
    app: BACKUP_APP, format: 1, exportedAt: new Date().toISOString(),
    data: JSON.parse(serialize(s)) as unknown,
    assets: img ? { 'card-image': { mime: img.mime, base64: img.data.toString('base64') } } : {},
  };
}

/** Replace the current data (inside mutate) with a backup. Throws on anything that does not look like our backup. */
export async function importBackup(target: Store, raw: unknown) {
  const b = raw as { app?: string; format?: number; data?: Record<string, unknown>; assets?: Record<string, { mime: string; base64: string }> };
  if (!b || b.app !== BACKUP_APP || b.format !== 1 || !b.data) throw new Error('NOT_A_BACKUP');
  const d = b.data;
  const lists = ['roles', 'users', 'categories', 'guests', 'qr', 'qrEvents', 'tx', 'activity'];
  if (!lists.every((k) => Array.isArray(d[k])) || typeof d.secret !== 'string' || typeof d.settings !== 'object' || !(d.roles as { isOwner?: boolean }[]).some((r) => r.isOwner)) throw new Error('NOT_A_BACKUP');
  const next = revive(JSON.stringify(d));
  (Object.keys(next) as (keyof Store)[]).forEach((k) => { (target as unknown as Record<string, unknown>)[k] = next[k]; });
  const img = b.assets?.['card-image'];
  if (img && /^image\/(png|jpeg)$/.test(img.mime)) await setAsset('card-image', { mime: img.mime, data: Buffer.from(img.base64, 'base64') });
  else await setAsset('card-image', null);
}
