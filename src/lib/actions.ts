'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import QRCode from 'qrcode';
import { z } from 'zod';
import type { ActionResult, ScanResult } from './types';
import { db, getAsset, importBackup, logActivity, mutate, setAsset } from './store';
import { assertPermission, ForbiddenError, getSession, LOCALE_COOKIE, SESSION_COOKIE, sessionCookieValue } from './session';
import * as svc from './services';
import { RuleError } from './services';
import { hashPassword, qrPayload, verifyPassword } from './tokens';
import { firstAllowedPath } from './permissions';
import { displayPhone, isValidPhone, normalizePhone } from './normalize';
import { rateLimit } from './rate-limit';

/** Every action runs inside mutate(): atomic, and nothing is saved if it fails. */
async function run<T>(fn: () => Promise<T> | T): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await mutate(fn) };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message, code: e.code };
    if (e instanceof ForbiddenError) return { ok: false, error: 'لا تملك صلاحية لهذا الإجراء', code: 'FORBIDDEN' };
    if (e instanceof z.ZodError) return { ok: false, error: e.issues[0]?.message ?? 'بيانات غير صالحة', code: 'VALIDATION' };
    console.error(e);
    return { ok: false, error: 'حدث خطأ غير متوقع، لم يتغيّر شيء', code: 'UNKNOWN' };
  }
}

async function qrDataUrl(token: string) {
  return QRCode.toDataURL(qrPayload(token), { errorCorrectionLevel: 'Q', margin: 4, width: 1024, color: { dark: '#141B2D', light: '#FFFFFF' } });
}

// ------------------------------------------------------------------ auth
const passwordSchema = z.string().min(8, 'كلمة المرور 8 أحرف على الأقل').max(128);

async function startSession(userId: string, remember: boolean) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sessionCookieValue(userId), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', ...(remember ? { maxAge: 60 * 60 * 24 * 14 } : {}) });
}

export async function loginAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const identifier = String(form.get('identifier') ?? '').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  const ip = (await headers()).get('x-forwarded-for') ?? 'local';
  if (!rateLimit(`login:${ip}:${identifier}`, 5, 5 * 60_000)) return { ok: false, error: 'محاولات كثيرة. حاول بعد 5 دقائق.', code: 'RATE_LIMIT' };
  return mutate(async () => {
    const st = db();
    const u = identifier ? st.users.find((x) => x.username.toLowerCase() === identifier || (!!x.email && x.email.toLowerCase() === identifier)) : undefined;
    // same message whether the user exists or not
    if (!verifyPassword(password, u ? st.auth[u.id]?.hash : undefined) || !u) return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة', code: 'INVALID' };
    if (u.status !== 'active') return { ok: false, error: 'هذا الحساب موقوف. تواصل مع المالك.', code: 'DISABLED' };
    await startSession(u.id, form.get('remember') === 'on');
    (await cookies()).set(LOCALE_COOKIE, u.locale, { path: '/', sameSite: 'lax' });
    u.lastActiveAt = new Date().toISOString();
    u.online = true;
    logActivity(u.id, 'auth.login', 'auth', 'user', u.id, {});
    const role = st.roles.find((r) => r.id === u.roleId)!;
    const perms = new Set(role.isOwner ? st.roles.find((r) => r.isOwner)!.permissions : role.permissions);
    const next = String(form.get('next') ?? '');
    redirect(next.startsWith('/') && !next.startsWith('//') ? next : firstAllowedPath(perms));
  });
}

/** First run only: the owner sets their password. Refused once the owner has one. */
export async function setupOwnerAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const password = String(form.get('password') ?? '');
  const confirm = String(form.get('confirm') ?? '');
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message, code: 'VALIDATION' };
  if (password !== confirm) return { ok: false, error: 'كلمتا المرور غير متطابقتين', code: 'VALIDATION' };
  return mutate(async () => {
    const st = db();
    const owner = st.users.find((u) => st.roles.find((r) => r.id === u.roleId)?.isOwner);
    if (!owner || st.auth[owner.id]) return { ok: false, error: 'تم إعداد الحساب مسبقاً. سجّل الدخول.', code: 'ALREADY_SET' };
    st.auth[owner.id] = { hash: hashPassword(password), ver: 1 };
    await startSession(owner.id, true);
    owner.lastActiveAt = new Date().toISOString();
    owner.online = true;
    logActivity(owner.id, 'auth.owner_setup', 'auth', 'user', owner.id, {});
    redirect('/settings');
  });
}

export async function logoutAction() {
  await mutate(async () => {
    const s = await getSession();
    if (s) { s.user.online = false; logActivity(s.user.id, 'auth.logout', 'auth', 'user', s.user.id, {}); }
  });
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}

export async function setLocaleAction(locale: 'ar' | 'en') {
  (await cookies()).set(LOCALE_COOKIE, locale, { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 365 });
  await mutate(async () => {
    const s = await getSession();
    if (s) s.user.locale = locale;
  });
  revalidatePath('/', 'layout');
}

export async function changePasswordAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('profile.view');
    const st = db();
    if (!verifyPassword(String(form.get('current') ?? ''), st.auth[actor.user.id]?.hash)) throw new RuleError('INVALID', 'كلمة المرور الحالية غير صحيحة');
    const next = passwordSchema.parse(String(form.get('password') ?? ''));
    if (next !== String(form.get('confirm') ?? '')) throw new RuleError('VALIDATION', 'كلمتا المرور غير متطابقتين');
    const ver = (st.auth[actor.user.id]?.ver ?? 0) + 1;
    st.auth[actor.user.id] = { hash: hashPassword(next), ver }; // signs out other devices
    await startSession(actor.user.id, true);
    logActivity(actor.user.id, 'auth.password_changed', 'profile', 'user', actor.user.id, {});
  });
}

export async function resetStaffPasswordAction(userId: string, password: string) {
  return run(async () => {
    const actor = await assertPermission('staff.edit');
    const st = db();
    const u = st.users.find((x) => x.id === userId);
    if (!u) throw new RuleError('NOT_FOUND', 'الحساب غير موجود');
    if (u.id === actor.user.id) throw new RuleError('SELF', 'غيّر كلمة مرورك من الملف الشخصي');
    if (st.roles.find((r) => r.id === u.roleId)?.isOwner && !actor.isOwner) throw new RuleError('OWNER', 'لا يمكنك تغيير كلمة مرور المالك');
    const pw = passwordSchema.parse(password);
    st.auth[u.id] = { hash: hashPassword(pw), ver: (st.auth[u.id]?.ver ?? 0) + 1 };
    u.online = false;
    logActivity(actor.user.id, 'staff.password_reset', 'staff', 'user', u.id, {});
    revalidatePath(`/staff/${u.id}`);
  });
}

// ------------------------------------------------------------------ guests
const guestSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم مطلوب'),
  phone: z.string().trim().refine((v) => !v || isValidPhone(v), 'رقم هاتف غير صالح'),
  categoryId: z.string().min(1, 'اختر الفئة'),
  allowed: z.coerce.number().int('العدد يجب أن يكون رقماً صحيحاً').min(1, 'العدد يجب أن يكون 1 على الأقل'),
  notes: z.string().max(1000).default(''),
  internalRef: z.string().max(200).default(''),
});

export async function checkDuplicatesAction(fullName: string, phone: string, excludeId?: string) {
  return run(async () => {
    await assertPermission('guests.create', 'guests.edit');
    return svc.findDuplicates(fullName, phone, excludeId).map((d) => ({ id: d.guest.id, name: d.guest.fullName, code: d.guest.code, allowed: d.guest.allowed, phone: d.guest.phone, samePhone: d.samePhone, sim: Math.round(d.sim * 100) }));
  });
}

export async function saveGuestAction(form: FormData) {
  return run(async () => {
    const id = String(form.get('id') ?? '');
    const actor = await assertPermission(id ? 'guests.edit' : 'guests.create');
    const input = guestSchema.parse(Object.fromEntries(form));
    if (!id) {
      const dups = svc.findDuplicates(input.fullName, input.phone);
      if (dups.length && form.get('force') !== '1') throw new RuleError('DUPLICATE', 'تكرار محتمل');
      const g = svc.createGuest(actor, input);
      let qr: { dataUrl: string; payloadPreview: string } | undefined;
      if (actor.permissions.has('qr.generate')) { // every new guest gets a code straight away
        const res = svc.generateQr(actor, g.id);
        qr = { dataUrl: await qrDataUrl(res.token), payloadPreview: 'WG1:' + '•'.repeat(16) };
      }
      revalidatePath('/guests'); revalidatePath('/dashboard');
      return { id: g.id, code: g.code, name: g.fullName, qr };
    }
    const g = svc.updateGuest(actor, id, input);
    revalidatePath('/guests'); revalidatePath(`/guests/${id}`);
    return { id: g.id, code: g.code, name: g.fullName, qr: undefined };
  });
}

export async function deleteGuestAction(id: string) {
  return run(async () => {
    const actor = await assertPermission('guests.delete');
    svc.deleteGuest(actor, id);
    revalidatePath('/guests'); revalidatePath('/invitations'); revalidatePath('/dashboard');
  });
}

export async function archiveGuestAction(id: string, archived: boolean) {
  return run(async () => {
    const actor = await assertPermission('guests.archive');
    svc.setArchived(actor, id, archived);
    revalidatePath('/guests'); revalidatePath(`/guests/${id}`);
  });
}

export async function importGuestsAction(rows: { fullName: string; phone: string; category: string; allowed: number; notes: string }[]) {
  return run(async () => {
    const actor = await assertPermission('guests.create');
    const s = db();
    // validate everything first: all or nothing
    const prepared = rows.map((r, i) => {
      const cat = s.categories.find((c) => c.nameAr === r.category.trim() || c.nameEn.toLowerCase() === r.category.trim().toLowerCase()) ?? s.categories.find((c) => c.id === 'c-other')!;
      const parsed = guestSchema.safeParse({ fullName: r.fullName, phone: r.phone, categoryId: cat.id, allowed: r.allowed, notes: r.notes, internalRef: '' });
      if (!parsed.success) throw new RuleError('ROW_INVALID', `الصف ${i + 2}: ${parsed.error.issues[0].message}`);
      if (parsed.data.allowed > s.settings.maxAllowed) throw new RuleError('ROW_INVALID', `الصف ${i + 2}: العدد أكبر من الحد`);
      return parsed.data;
    });
    prepared.forEach((p) => {
      const g = svc.createGuest(actor, { ...p, phone: p.phone ? displayPhone(p.phone) : '' });
      if (actor.permissions.has('qr.generate')) svc.generateQr(actor, g.id); // ready to send
    });
    logActivity(actor.user.id, 'guests.imported', 'guests', 'import', '-', { count: prepared.length });
    revalidatePath('/guests');
    return { created: prepared.length };
  });
}

// ------------------------------------------------------------------ QR
export async function generateQrAction(guestId: string) {
  return run(async () => {
    const actor = await assertPermission('qr.generate');
    const res = svc.generateQr(actor, guestId);
    revalidatePath('/qr-codes'); revalidatePath(`/guests/${guestId}`);
    return { dataUrl: await qrDataUrl(res.token), name: res.guest.fullName, code: res.guest.code, allowed: res.guest.allowed };
  });
}

export async function bulkGenerateAction(guestIds: string[]) {
  return run(async () => {
    const actor = await assertPermission('qr.generate');
    const out: { code: string; name: string; dataUrl: string }[] = [];
    for (const id of guestIds.slice(0, 200)) {
      try {
        const res = svc.generateQr(actor, id);
        out.push({ code: res.guest.code, name: res.guest.fullName, dataUrl: await qrDataUrl(res.token) });
      } catch { /* skip guests that already have an active code */ }
    }
    revalidatePath('/qr-codes');
    return out;
  });
}

export async function regenerateQrAction(guestId: string) {
  return run(async () => {
    const actor = await assertPermission('qr.regenerate');
    const res = svc.regenerateQr(actor, guestId);
    revalidatePath('/qr-codes'); revalidatePath(`/guests/${guestId}`);
    return { dataUrl: await qrDataUrl(res.token), name: res.guest.fullName, code: res.guest.code, allowed: res.guest.allowed };
  });
}

export async function revokeQrAction(guestId: string, reason: string) {
  return run(async () => {
    const actor = await assertPermission('qr.revoke');
    svc.revokeQr(actor, guestId, reason.trim() || 'أُوقفت الدعوة');
    revalidatePath('/qr-codes'); revalidatePath(`/guests/${guestId}`); revalidatePath('/guests'); revalidatePath('/invitations');
  });
}

export async function logDownloadAction(guestId: string) {
  return run(async () => {
    const actor = await assertPermission('qr.download');
    const q = db().qr.find((x) => x.guestId === guestId && x.status === 'active');
    if (q) db().qrEvents.push({ id: crypto.randomUUID(), qrId: q.id, actorId: actor.user.id, type: 'downloaded', at: new Date().toISOString(), meta: {} });
    logActivity(actor.user.id, 'qr.downloaded', 'qr', 'guest', guestId, {});
  });
}

export async function markSentAction(guestId: string, kind: 'invite' | 'reminder' | 'thanks', sent: boolean) {
  return run(async () => {
    const actor = await assertPermission('qr.download');
    const g = db().guests.find((x) => x.id === guestId);
    if (!g) throw new RuleError('NOT_FOUND', 'الضيف غير موجود');
    const at = sent ? new Date().toISOString() : null;
    if (kind === 'reminder') g.remindedAt = at; else if (kind === 'thanks') g.thankedAt = at; else g.invitedAt = at;
    logActivity(actor.user.id, `${kind}.${sent ? 'sent' : 'unmarked'}`, 'qr', 'guest', guestId, { code: g.code });
  });
}

// ------------------------------------------------------------------ check-in
export async function validateScanAction(payload: string): Promise<ActionResult<ScanResult>> {
  return run(async () => {
    const actor = await assertPermission('checkin.scan');
    if (!rateLimit(`scan:${actor.user.id}`, 60, 60_000)) throw new RuleError('RATE_LIMIT', 'محاولات مسح كثيرة، انتظر قليلاً');
    return svc.validateScan(actor, payload);
  });
}

const checkinSchema = z.object({
  guestId: z.string().min(1), qrId: z.string().nullable(), count: z.number().int().min(1),
  method: z.enum(['qr', 'manual', 'override']), idempotencyKey: z.string().uuid(), reason: z.string().optional(),
});

export async function checkinAction(raw: z.infer<typeof checkinSchema>) {
  return run(async () => {
    const input = checkinSchema.parse(raw);
    const need = input.method === 'qr' ? 'checkin.confirm' : input.method === 'manual' ? 'checkin.manual' : 'checkin.override';
    const actor = await assertPermission(need);
    if (input.method === 'qr' && !actor.permissions.has('checkin.scan')) throw new ForbiddenError('checkin.scan');
    const ua = (await headers()).get('user-agent') ?? '';
    const device = /iPhone/.test(ua) ? 'iPhone · Safari' : /Android/.test(ua) ? 'Android · Chrome' : 'Web';
    const res = svc.performCheckin(actor, { ...input, device });
    revalidatePath('/dashboard'); revalidatePath('/attendance');
    return { code: res.tx.code, count: res.tx.count, remaining: res.remaining, at: res.tx.at, replayed: res.replayed, method: res.tx.method };
  });
}

export async function manualSearchAction(q: string) {
  return run(async () => {
    await assertPermission('guests.search');
    return svc.searchForCheckin(q);
  });
}

export async function correctAttendanceAction(txId: string, newCount: number, reason: string, full: boolean) {
  return run(async () => {
    const actor = await assertPermission(full ? 'checkin.undo' : 'attendance.correct');
    const rev = svc.correctAttendance(actor, txId, newCount, reason, full);
    revalidatePath('/attendance'); revalidatePath('/dashboard');
    return { code: rev.code };
  });
}

// ------------------------------------------------------------------ roles & staff
export async function saveRoleAction(roleId: string, perms: string[], nameAr: string, description: string) {
  return run(async () => {
    const actor = await assertPermission('roles.assign_permissions');
    svc.saveRolePermissions(actor, roleId, perms, { nameAr, description });
    revalidatePath('/', 'layout');
  });
}

export async function createRoleAction(form: FormData) {
  await mutate(async () => {
    const actor = await assertPermission('roles.create');
    const name = String(form.get('nameAr') ?? '').trim();
    if (name.length < 2) return;
    const id = svc.createRole(actor, name, String(form.get('description') ?? ''));
    redirect(`/roles/${id}`);
  });
}

const staffSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم مطلوب'), username: z.string().trim().regex(/^[a-z0-9._]{3,30}$/i, 'اسم مستخدم: أحرف إنجليزية وأرقام فقط'),
  email: z.string().trim().email('بريد غير صالح').or(z.literal('')), phone: z.string().trim().default(''), roleId: z.string().min(1), entrance: z.string().default('—'), notes: z.string().default(''),
});
export async function createStaffAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('staff.create');
    const input = staffSchema.parse(Object.fromEntries(form));
    const password = passwordSchema.parse(String(form.get('password') ?? ''));
    const id = svc.createStaff(actor, { ...input, phone: input.phone ? normalizePhone(input.phone) : '' });
    db().auth[id] = { hash: hashPassword(password), ver: 1 };
    revalidatePath('/staff');
    return { id };
  });
}

export async function setStaffStatusAction(userId: string, status: 'active' | 'suspended') {
  return run(async () => {
    const actor = await assertPermission('staff.deactivate');
    svc.setUserStatus(actor, userId, status);
    revalidatePath('/staff'); revalidatePath(`/staff/${userId}`);
  });
}

export async function changeRoleAction(userId: string, roleId: string) {
  return run(async () => {
    const actor = await assertPermission('staff.edit');
    svc.changeUserRole(actor, userId, roleId);
    revalidatePath('/staff'); revalidatePath(`/staff/${userId}`);
  });
}

export async function revokeSessionsAction(userId: string) {
  return run(async () => {
    const actor = await assertPermission('staff.revoke_sessions');
    const st = db();
    const u = st.users.find((x) => x.id === userId);
    if (!u) throw new RuleError('NOT_FOUND', 'الحساب غير موجود');
    if (st.roles.find((r) => r.id === u.roleId)?.isOwner && !actor.isOwner) throw new RuleError('OWNER', 'لا يمكنك إنهاء جلسات المالك');
    u.online = false;
    if (st.auth[u.id]) st.auth[u.id].ver += 1; // every device of this user is signed out
    logActivity(actor.user.id, 'staff.sessions_revoked', 'staff', 'user', userId, {});
    revalidatePath(`/staff/${userId}`);
  });
}

// ------------------------------------------------------------------ settings & profile
export async function saveSettingsAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('settings.edit');
    const s = db().settings;
    const before: Record<string, unknown> = { ...s };
    const after = s as unknown as Record<string, unknown>;
    const str = (k: string) => (form.has(k) ? String(form.get(k)) : undefined);
    const bool = (k: string) => (form.has(`${k}__present`) ? form.get(k) === 'on' : undefined);
    const patch: Partial<typeof s> = {};
    (['weddingName', 'groomName', 'brideName', 'monogram', 'date', 'time', 'timezone', 'venueName', 'venueAddress', 'cardNote', 'inviteMessage', 'reminderMessage', 'thanksMessage'] as const).forEach((k) => { const v = str(k); if (v !== undefined) (patch as Record<string, unknown>)[k] = v.replace(/\r\n/g, '\n').trim().slice(0, 2000); });
    (['partialAttendance', 'manualSearch', 'autoReturn', 'haptics', 'overridePolicy', 'qrExpiry'] as const).forEach((k) => { const v = bool(k); if (v !== undefined) patch[k] = v; });
    if (form.has('autoReturnSeconds')) patch.autoReturnSeconds = Math.min(15, Math.max(2, Number(form.get('autoReturnSeconds'))));
    if (form.has('recentCount')) patch.recentCount = Math.min(20, Math.max(1, Number(form.get('recentCount'))));
    if (form.has('maxAllowed')) patch.maxAllowed = Math.min(50, Math.max(1, Number(form.get('maxAllowed'))));
    if (form.has('duplicateBehaviour')) patch.duplicateBehaviour = form.get('duplicateBehaviour') === 'reject' ? 'reject' : 'warn';
    Object.assign(s, patch);
    const diff = Object.fromEntries(Object.keys(patch).filter((k) => String(before[k]) !== String(after[k])).map((k) => [k, { from: before[k], to: after[k] }]));
    logActivity(actor.user.id, 'settings.update', 'settings', 'settings', 'wedding', diff);
    revalidatePath('/', 'layout');
  });
}

/** Image shown on the invitation card instead of the monogram. image: string = new, null = remove, undefined = keep. */
export async function setCardImageAction(op: { image?: string | null; shape?: 'contain' | 'circle' }) {
  return run(async () => {
    const actor = await assertPermission('settings.edit');
    const st = db();
    if (typeof op.image === 'string') {
      const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(op.image);
      if (!m) throw new RuleError('VALIDATION', 'الصورة يجب أن تكون PNG أو JPG');
      const data = Buffer.from(m[2], 'base64');
      if (data.length > 1_500_000) throw new RuleError('VALIDATION', 'الصورة كبيرة جداً');
      const sig = m[1] === 'image/png' ? data.subarray(0, 4).toString('hex') === '89504e47' : data.subarray(0, 2).toString('hex') === 'ffd8';
      if (!sig) throw new RuleError('VALIDATION', 'ملف الصورة غير صالح');
      await setAsset('card-image', { mime: m[1], data });
      st.settings.cardImageVer = Date.now();
    } else if (op.image === null) {
      await setAsset('card-image', null);
      st.settings.cardImageVer = 0;
    }
    if (op.shape) st.settings.cardImageShape = op.shape === 'circle' ? 'circle' : 'contain';
    logActivity(actor.user.id, 'settings.card_image', 'settings', 'settings', 'wedding', { image: !!st.settings.cardImageVer, shape: st.settings.cardImageShape });
    revalidatePath('/', 'layout');
  });
}

/** Owner only: replace ALL data with a backup file. Everyone (including the owner) signs in again afterwards. */
export async function restoreBackupAction(text: string, confirmWord: string) {
  return run(async () => {
    const actor = await assertPermission('settings.edit');
    if (!actor.isOwner) throw new ForbiddenError('owner');
    if (confirmWord.trim() !== 'استرجاع') throw new RuleError('CONFIRM', 'اكتب كلمة «استرجاع» للتأكيد');
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { throw new RuleError('VALIDATION', 'الملف ليس نسخة احتياطية صالحة'); }
    try { await importBackup(db(), raw); } catch { throw new RuleError('VALIDATION', 'الملف ليس نسخة احتياطية من هذا التطبيق'); }
    logActivity(actor.user.id, 'backup.restored', 'settings', 'backup', '-', {});
    revalidatePath('/', 'layout');
  });
}

/** Wedding colours and card layout: applied to the whole app, the cards and the guest page. */
export async function setLookAction(op: { theme?: string; design?: string }) {
  return run(async () => {
    const actor = await assertPermission('settings.edit');
    const s = db().settings;
    if (op.theme && ['navy', 'rose', 'emerald', 'ivory'].includes(op.theme)) s.theme = op.theme as typeof s.theme;
    if (op.design && ['classic', 'minimal', 'floral'].includes(op.design)) s.cardDesign = op.design as typeof s.cardDesign;
    logActivity(actor.user.id, 'settings.theme', 'settings', 'settings', 'wedding', { theme: s.theme, design: s.cardDesign });
    revalidatePath('/', 'layout');
  });
}

/** The WhatsApp link-preview image, drawn in the browser (canvas shapes Arabic correctly) and stored here. */
export async function setPreviewImageAction(dataUrl: string, sig: string, iconDataUrl: string) {
  return run(async () => {
    await assertPermission('settings.edit', 'qr.download');
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) throw new RuleError('VALIDATION', 'صورة غير صالحة');
    const data = Buffer.from(m[1], 'base64');
    if (data.length > 900_000 || data.subarray(0, 2).toString('hex') !== 'ffd8') throw new RuleError('VALIDATION', 'صورة غير صالحة');
    const i = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(iconDataUrl);
    const icon = i ? Buffer.from(i[1], 'base64') : null;
    if (!icon || icon.length > 900_000 || icon.subarray(0, 4).toString('hex') !== '89504e47') throw new RuleError('VALIDATION', 'أيقونة غير صالحة');
    const st = db();
    if (st.settings.ogSig === sig) return; // already up to date (another device did it)
    await setAsset('og-image', { mime: 'image/jpeg', data });
    await setAsset('app-icon', { mime: 'image/png', data: icon });
    st.settings.ogImageVer = Date.now();
    st.settings.appIconVer = st.settings.ogImageVer;
    st.settings.ogSig = sig.slice(0, 2000);
  });
}

// ------------------------------------------------------------------ landing page
export async function saveLandingAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('settings.edit');
    const l = db().settings.landing;
    const txt = (k: string, max = 3000) => String(form.get(k) ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
    l.welcome = txt('welcome', 400); l.story = txt('story'); l.schedule = txt('schedule', 1500); l.notes = txt('notes', 1500); l.closing = txt('closing', 400);
    const map = txt('mapUrl', 600);
    if (map && !/^https:\/\/[^\s]+$/.test(map)) throw new RuleError('VALIDATION', 'رابط الخريطة يجب أن يبدأ بـ https://');
    l.mapUrl = map;
    l.enabled = form.get('enabled') === 'on';
    l.showVenue = form.get('showVenue') === 'on';
    l.showCountdown = form.get('showCountdown') === 'on';
    l.envelope = form.get('envelope') === 'on';
    l.musicAuto = form.get('musicAuto') === 'on';
    logActivity(actor.user.id, 'settings.landing', 'settings', 'settings', 'landing', { enabled: l.enabled, showVenue: l.showVenue });
    revalidatePath('/', 'layout');
  });
}

/** Photos of the public page: the big photo at the top, and up to 8 in the gallery. */
export async function setLandingPhotoAction(op: { slot: 'hero' | 'gallery'; image?: string | null; remove?: number }) {
  return run(async () => {
    await assertPermission('settings.edit');
    const l = db().settings.landing;
    let data: { mime: string; data: Buffer } | null = null;
    if (typeof op.image === 'string') {
      const m = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(op.image);
      if (!m) throw new RuleError('VALIDATION', 'الصورة يجب أن تكون PNG أو JPG');
      const buf = Buffer.from(m[2], 'base64');
      const ok = m[1] === 'image/png' ? buf.subarray(0, 4).toString('hex') === '89504e47' : buf.subarray(0, 2).toString('hex') === 'ffd8';
      if (!ok || buf.length > 2_500_000) throw new RuleError('VALIDATION', 'ملف الصورة غير صالح أو كبير');
      data = { mime: m[1], data: buf };
    }
    if (op.slot === 'hero') {
      if (data) { await setAsset('landing-hero', data); l.heroVer = Date.now(); }
      else if (op.image === null) { await setAsset('landing-hero', null); l.heroVer = 0; }
    } else {
      if (data) {
        if (l.gallery.length >= 8) throw new RuleError('LIMIT', 'الحد 8 صور');
        const v = Date.now(); await setAsset(`landing-g-${v}`, data); l.gallery = [...l.gallery, v];
      } else if (op.remove) {
        await setAsset(`landing-g-${op.remove}`, null); l.gallery = l.gallery.filter((x) => x !== op.remove);
      }
    }
    revalidatePath('/', 'layout');
  });
}

/**
 * Music upload in pieces: Vercel accepts at most ~4.5 MB per request, songs are bigger.
 * The browser sends 2 MB slices, then «finish» joins them.
 */
export async function musicChunkAction(form: FormData) {
  return run(async () => {
    await assertPermission('settings.edit');
    const uploadId = String(form.get('id') ?? '');
    const index = Number(form.get('index'));
    const part = form.get('part');
    if (!/^[a-z0-9]{8,24}$/.test(uploadId) || !Number.isInteger(index) || index < 0 || index > 12 || !(part instanceof Blob)) throw new RuleError('VALIDATION', 'جزء غير صالح');
    if (part.size > 3_200_000) throw new RuleError('VALIDATION', 'جزء كبير');
    const data = Buffer.from(await part.arrayBuffer());
    await setAsset(`music-part-${uploadId}-${index}`, { mime: 'application/octet-stream', data });
  });
}

export async function musicFinishAction(uploadId: string, parts: number, mime: string, name: string) {
  return run(async () => {
    await assertPermission('settings.edit');
    if (!/^[a-z0-9]{8,24}$/.test(uploadId) || parts < 1 || parts > 12) throw new RuleError('VALIDATION', 'رفع غير صالح');
    if (!['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/x-m4a', 'audio/ogg', 'audio/wav'].includes(mime)) throw new RuleError('VALIDATION', 'صيغة الصوت غير مدعومة (MP3 أو M4A)');
    const bufs: Buffer[] = [];
    for (let i = 0; i < parts; i++) {
      const a = await getAsset(`music-part-${uploadId}-${i}`);
      if (!a) throw new RuleError('VALIDATION', 'لم يكتمل الرفع، أعد المحاولة');
      bufs.push(a.data);
    }
    const data = Buffer.concat(bufs);
    if (data.length > 16_000_000) throw new RuleError('VALIDATION', 'الملف أكبر من 16MB');
    await setAsset('landing-music', { mime, data });
    for (let i = 0; i < parts; i++) await setAsset(`music-part-${uploadId}-${i}`, null);
    const l = db().settings.landing;
    l.musicVer = Date.now();
    l.musicName = name.slice(0, 120);
    revalidatePath('/', 'layout');
  });
}

export async function removeMusicAction() {
  return run(async () => {
    await assertPermission('settings.edit');
    await setAsset('landing-music', null);
    const l = db().settings.landing;
    l.musicVer = 0; l.musicName = '';
    revalidatePath('/', 'layout');
  });
}

export async function setOnboardingAction(op: { rehearsalDone?: boolean; hidden?: boolean }) {
  return run(async () => {
    await assertPermission('settings.edit');
    const s = db().settings;
    if (op.rehearsalDone !== undefined) s.rehearsalDone = op.rehearsalDone;
    if (op.hidden !== undefined) s.onboardingHidden = op.hidden;
    revalidatePath('/dashboard');
  });
}

export async function saveProfileAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('profile.edit');
    const fullName = String(form.get('fullName') ?? '').trim();
    if (fullName.length < 2) throw new RuleError('VALIDATION', 'الاسم مطلوب');
    actor.user.fullName = fullName;
    actor.user.phone = String(form.get('phone') ?? '');
    logActivity(actor.user.id, 'profile.update', 'profile', 'user', actor.user.id, {});
    revalidatePath('/', 'layout');
  });
}

export async function createCategoryAction(form: FormData) {
  return run(async () => {
    const actor = await assertPermission('categories.create');
    const nameAr = String(form.get('nameAr') ?? '').trim();
    const nameEn = String(form.get('nameEn') ?? '').trim() || nameAr;
    const color = String(form.get('color') ?? '#8E6FA8');
    if (nameAr.length < 2) throw new RuleError('VALIDATION', 'اسم الفئة مطلوب');
    const s = db();
    const id = `c-${crypto.randomUUID().slice(0, 8)}`;
    s.categories.push({ id, nameAr, nameEn, color: /^#[0-9a-f]{6}$/i.test(color) ? color : '#8E6FA8', sort: s.categories.length + 1, archived: false });
    logActivity(actor.user.id, 'category.created', 'categories', 'category', id, { name: nameAr });
    revalidatePath('/guests/categories');
  });
}

export async function archiveCategoryAction(id: string) {
  return run(async () => {
    const actor = await assertPermission('categories.delete');
    const c = db().categories.find((x) => x.id === id);
    if (c) c.archived = true;
    logActivity(actor.user.id, 'category.archived', 'categories', 'category', id, {});
    revalidatePath('/guests/categories');
  });
}
