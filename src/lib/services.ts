import 'server-only';
import type { CheckinMethod, Guest, ScanResult, Session, Tx } from './types';
import { db, logActivity } from './store';
import { checkedInFor, summaries } from './derive';
import { normalizeName, normalizePhone, similarity } from './normalize';
import { hashToken, newQrToken, parsePayload, uuid } from './tokens';

/**
 * Business rules. Each function mirrors a SQL function in supabase/migrations
 * (create_guest, generate_qr, perform_checkin, correct_attendance, ...).
 * Permission checks happen in lib/actions.ts BEFORE these are called, and the
 * SQL versions check again with has_permission() — never trust the client.
 */
export class RuleError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

const nowIso = () => new Date().toISOString();
const catName = (id: string) => db().categories.find((c) => c.id === id)?.nameAr ?? '—';
const userName = (id: string) => db().users.find((u) => u.id === id)?.fullName ?? '—';

// ---------------------------------------------------------------- guests
export interface GuestInput { fullName: string; phone: string; categoryId: string; allowed: number; notes: string; internalRef: string }

export function findDuplicates(fullName: string, phone: string, excludeId?: string) {
  const np = phone ? normalizePhone(phone) : '';
  return db().guests.filter((x) => x.id !== excludeId && !x.archivedAt).map((x) => {
    const samePhone = !!np && x.normalizedPhone === np;
    const sim = similarity(x.fullName, fullName);
    return { guest: x, samePhone, sim };
  }).filter((d) => d.samePhone || d.sim >= 0.72).sort((a, b) => Number(b.samePhone) - Number(a.samePhone) || b.sim - a.sim).slice(0, 5);
}

export function createGuest(actor: Session, input: GuestInput): Guest {
  const s = db();
  if (input.allowed < 1 || input.allowed > s.settings.maxAllowed) throw new RuleError('ALLOWED_RANGE', `العدد يجب أن يكون بين 1 و ${s.settings.maxAllowed}`);
  s.seq.guest += 1;
  const t = nowIso();
  const g: Guest = { id: `g-${uuid()}`, code: `WG-${String(s.seq.guest).padStart(4, '0')}`, fullName: input.fullName.trim(), normalizedName: normalizeName(input.fullName),
    phone: input.phone.trim(), normalizedPhone: input.phone ? normalizePhone(input.phone) : '', categoryId: input.categoryId, allowed: input.allowed,
    notes: input.notes, internalRef: input.internalRef, createdBy: actor.user.id, createdAt: t, updatedAt: t, archivedAt: null };
  s.guests.unshift(g);
  logActivity(actor.user.id, 'guest.created', 'guests', 'guest', g.id, { code: g.code });
  return g;
}

export function updateGuest(actor: Session, id: string, input: GuestInput): Guest {
  const s = db();
  const g = s.guests.find((x) => x.id === id);
  if (!g) throw new RuleError('NOT_FOUND', 'الضيف غير موجود');
  const ci = checkedInFor(id);
  if (input.allowed < Math.max(1, ci)) throw new RuleError('BELOW_CHECKED_IN', `دخل ${ci} من هذه الدعوة، لا يمكن التخفيض لأقل من ذلك`);
  if (input.allowed > s.settings.maxAllowed) throw new RuleError('ALLOWED_RANGE', `الحد الأقصى ${s.settings.maxAllowed}`);
  const changed = (Object.keys(input) as (keyof GuestInput)[]).filter((k) => String(g[k]) !== String(input[k]));
  Object.assign(g, { ...input, fullName: input.fullName.trim(), normalizedName: normalizeName(input.fullName), normalizedPhone: input.phone ? normalizePhone(input.phone) : '', updatedAt: nowIso() });
  logActivity(actor.user.id, 'guest.updated', 'guests', 'guest', id, { changed });
  return g;
}

export function setArchived(actor: Session, id: string, archived: boolean) {
  const g = db().guests.find((x) => x.id === id);
  if (!g) throw new RuleError('NOT_FOUND', 'الضيف غير موجود');
  g.archivedAt = archived ? nowIso() : null;
  logActivity(actor.user.id, archived ? 'guest.archived' : 'guest.restored', 'guests', 'guest', id, {});
}

/** Permanent delete, only while nobody from the invitation has checked in (attendance history is never erased). */
export function deleteGuest(actor: Session, id: string) {
  const s = db();
  const g = s.guests.find((x) => x.id === id);
  if (!g) throw new RuleError('NOT_FOUND', 'الضيف غير موجود');
  if (s.tx.some((t) => t.guestId === id)) throw new RuleError('HAS_ATTENDANCE', 'سُجّل حضور من هذه الدعوة، لذلك لا يمكن حذفها. استخدم «أرشفة» لإخفائها.');
  const qrIds = new Set(s.qr.filter((q) => q.guestId === id).map((q) => q.id));
  s.qr = s.qr.filter((q) => q.guestId !== id);
  s.qrEvents = s.qrEvents.filter((e) => !e.qrId || !qrIds.has(e.qrId));
  s.guests = s.guests.filter((x) => x.id !== id);
  logActivity(actor.user.id, 'guest.deleted', 'guests', 'guest', id, { name: g.fullName, code: g.code });
}

// ---------------------------------------------------------------- QR
export function generateQr(actor: Session, guestId: string) {
  const s = db();
  const g = s.guests.find((x) => x.id === guestId && !x.archivedAt);
  if (!g) throw new RuleError('NOT_FOUND', 'الضيف غير موجود أو مؤرشف');
  if (s.qr.some((q) => q.guestId === guestId && q.status === 'active')) throw new RuleError('QR_EXISTS', 'لهذه الدعوة رمز فعّال. استخدم «تجديد».');
  // a new card: earlier sends carried the old link, so the guest needs this one
  g.invitedAt = null; g.remindedAt = null;
  const token = newQrToken();
  const q = { id: `q-${uuid()}`, guestId, tokenHash: hashToken(token), status: 'active' as const, generatedBy: actor.user.id, generatedAt: nowIso(), revokedBy: null, revokedAt: null, revokeReason: null, expiresAt: s.settings.qrExpiry ? s.settings.qrExpiresAt : null, replacedBy: null, demoPlainToken: token };
  s.qr.push(q);
  s.qrEvents.push({ id: uuid(), qrId: q.id, actorId: actor.user.id, type: 'generated', at: q.generatedAt, meta: {} });
  logActivity(actor.user.id, 'qr.generated', 'qr', 'guest', guestId, { code: g.code });
  return { qr: q, token, guest: g };
}

export function regenerateQr(actor: Session, guestId: string) {
  const s = db();
  const old = s.qr.find((q) => q.guestId === guestId && q.status === 'active');
  if (old) { old.status = 'replaced'; delete old.demoPlainToken; }
  const res = generateQr(actor, guestId);
  if (old) old.replacedBy = res.qr.id;
  s.qrEvents.push({ id: uuid(), qrId: res.qr.id, actorId: actor.user.id, type: 'regenerated', at: nowIso(), meta: { previous: old?.id ?? null } });
  logActivity(actor.user.id, 'qr.regenerated', 'qr', 'guest', guestId, { previousInvalidated: !!old });
  return res;
}

export function revokeQr(actor: Session, guestId: string, reason: string) {
  const s = db();
  const q = s.qr.find((x) => x.guestId === guestId && x.status === 'active');
  if (!q) throw new RuleError('NO_ACTIVE_QR', 'لا يوجد رمز فعّال لهذه الدعوة');
  Object.assign(q, { status: 'revoked', revokedBy: actor.user.id, revokedAt: nowIso(), revokeReason: reason });
  delete q.demoPlainToken;
  s.qrEvents.push({ id: uuid(), qrId: q.id, actorId: actor.user.id, type: 'revoked', at: nowIso(), meta: { reason } });
  logActivity(actor.user.id, 'qr.revoked', 'qr', 'guest', guestId, { reason });
}

// ---------------------------------------------------------------- check-in
export function validateScan(actor: Session, payload: string): ScanResult {
  const s = db();
  const token = parsePayload(payload);
  const ev = (type: Parameters<typeof s.qrEvents.push>[0]['type'], qrId: string | null, meta: Record<string, unknown> = {}) =>
    s.qrEvents.push({ id: uuid(), qrId, actorId: actor.user.id, type, at: nowIso(), meta }); // token never stored
  if (!token) { ev('scan_invalid', null); return { status: 'invalid' }; }
  const q = s.qr.find((x) => x.tokenHash === hashToken(token));
  if (!q) { ev('scan_invalid', null); logActivity(actor.user.id, 'qr.scan_rejected', 'qr', 'qr', '-', { reason: 'invalid' }); return { status: 'invalid' }; }
  const g = s.guests.find((x) => x.id === q.guestId)!;
  const info = { name: g.fullName, code: g.code, category: catName(g.categoryId) };
  if (q.status === 'revoked') { ev('scan_revoked', q.id); logActivity(actor.user.id, 'qr.scan_rejected', 'qr', 'guest', g.id, { reason: 'revoked' }); return { status: 'revoked', guest: info, revokedAt: q.revokedAt, revokedBy: userName(q.revokedBy ?? '') }; }
  if (q.status === 'replaced') { ev('scan_invalid', q.id, { replaced: true }); return { status: 'replaced', guest: info }; }
  if (q.status === 'expired' || (q.expiresAt && new Date(q.expiresAt) <= new Date())) { ev('scan_expired', q.id); return { status: 'expired', guest: info }; }
  if (g.archivedAt) return { status: 'archived', guest: info };
  const ci = checkedInFor(g.id);
  const lastTx = [...s.tx].reverse().find((t) => t.guestId === g.id && t.kind === 'checkin');
  const last = lastTx ? { at: lastTx.at, employee: userName(lastTx.employeeId), method: lastTx.method, count: lastTx.count } : undefined;
  const remaining = Math.max(0, g.allowed - ci);
  if (remaining === 0) { ev('scan_duplicate', q.id); return { status: 'fully_used', qrId: q.id, guest: { id: g.id, ...info }, allowed: g.allowed, checkedIn: ci, remaining: 0, last }; }
  return { status: 'valid', qrId: q.id, guest: { id: g.id, ...info }, allowed: g.allowed, checkedIn: ci, remaining, last };
}

export interface CheckinInput { guestId: string; qrId: string | null; count: number; method: Exclude<CheckinMethod, 'correction'>; idempotencyKey: string; reason?: string; device?: string }

/**
 * Atomic check-in. Node runs this synchronously (no await inside), so two requests can never
 * interleave — the same guarantee perform_checkin() gets in Postgres from SELECT ... FOR UPDATE.
 */
export function performCheckin(actor: Session, input: CheckinInput) {
  const s = db();
  const prev = s.idem.get(input.idempotencyKey);
  if (prev) {
    const t = s.tx.find((x) => x.id === prev)!;
    return { replayed: true, tx: t, remaining: Math.max(0, s.guests.find((x) => x.id === t.guestId)!.allowed - checkedInFor(t.guestId)) };
  }
  if (!Number.isInteger(input.count) || input.count < 1) throw new RuleError('INVALID_COUNT', 'العدد غير صالح');
  if (input.method === 'override' && (input.reason ?? '').trim().length < 10) throw new RuleError('REASON_REQUIRED', 'سبب التجاوز إلزامي (10 أحرف على الأقل)');
  const g = s.guests.find((x) => x.id === input.guestId);
  if (!g || g.archivedAt) throw new RuleError('GUEST_NOT_ACTIVE', 'الدعوة غير فعّالة');
  if (input.method === 'qr') {
    const q = s.qr.find((x) => x.id === input.qrId && x.guestId === g.id);
    if (!q) throw new RuleError('QR_INVALID', 'رمز غير صالح');
    if (q.status === 'revoked') throw new RuleError('QR_REVOKED', 'الرمز ملغى');
    if (q.status === 'replaced') throw new RuleError('QR_REPLACED', 'رمز قديم بعد التجديد');
    if (q.status === 'expired' || (q.expiresAt && new Date(q.expiresAt) <= new Date())) throw new RuleError('QR_EXPIRED', 'الرمز منتهي');
  }
  const ci = checkedInFor(g.id);
  const remaining = g.allowed - ci;
  if (input.method !== 'override') {
    if (!s.settings.partialAttendance && input.count !== remaining) throw new RuleError('PARTIAL_DISABLED', 'الحضور الجزئي معطّل: يجب تسجيل كامل العدد');
    if (input.count > remaining) throw new RuleError('CAPACITY_EXCEEDED', remaining <= 0 ? 'الدعوة مستخدمة بالكامل' : `المتبقّي ${remaining} فقط`);
  }
  s.seq.tx += 1;
  const t: Tx = { id: uuid(), code: `TX-${s.seq.tx}`, guestId: g.id, qrId: input.method === 'qr' ? input.qrId : null, kind: 'checkin', count: input.count, method: input.method,
    employeeId: actor.user.id, status: 'valid', countsTowardCapacity: input.method !== 'override', idempotencyKey: input.idempotencyKey, reason: input.reason?.trim() || null,
    reversesId: null, device: input.device ?? 'Web', at: nowIso() };
  s.tx.push(t);
  s.idem.set(t.idempotencyKey, t.id);
  if (input.method === 'qr' && input.qrId) s.qrEvents.push({ id: uuid(), qrId: input.qrId, actorId: actor.user.id, type: 'scan_success', at: t.at, meta: { count: t.count } });
  logActivity(actor.user.id, `checkin.${input.method === 'qr' ? 'confirm' : input.method}`, 'checkin', 'guest', g.id, { count: t.count, tx: t.code, ...(t.reason ? { reason: t.reason } : {}) });
  return { replayed: false, tx: t, remaining: Math.max(0, remaining - (t.countsTowardCapacity ? t.count : 0)) };
}

export function searchForCheckin(q: string) {
  const s = db();
  const term = normalizeName(q);
  const phone = q.replace(/\D/g, '');
  if (term.length < 2) return [];
  const sm = summaries();
  return s.guests.filter((g) => !g.archivedAt && (g.normalizedName.includes(term) || (phone.length >= 3 && g.normalizedPhone.replace(/\D/g, '').includes(phone)) || g.code.toLowerCase().includes(q.toLowerCase().trim())))
    .slice(0, 20).map((g) => {
      const x = sm.get(g.id)!;
      // minimal fields only: masked phone
      return { id: g.id, name: g.fullName, code: g.code, maskedPhone: g.phone ? '••• ' + g.phone.replace(/\D/g, '').slice(-3) : '', allowed: g.allowed, checkedIn: x.checkedIn, remaining: x.remaining, qr: x.display };
    });
}

// ---------------------------------------------------------------- corrections
export function correctAttendance(actor: Session, txId: string, newCount: number, reason: string, full = false) {
  const s = db();
  const orig = s.tx.find((t) => t.id === txId && t.kind === 'checkin');
  if (!orig) throw new RuleError('NOT_FOUND', 'المعاملة غير موجودة');
  if (orig.status === 'reversed') throw new RuleError('ALREADY_REVERSED', 'تم التراجع عن هذه المعاملة مسبقاً');
  if (reason.trim().length < 10) throw new RuleError('REASON_REQUIRED', 'السبب إلزامي (10 أحرف على الأقل)');
  const target = full ? 0 : newCount;
  const alreadyReversed = s.tx.filter((t) => t.reversesId === orig.id).reduce((a, t) => a + t.count, 0); // negative
  const effective = orig.count + alreadyReversed;
  const delta = target - effective;
  if (delta >= 0) throw new RuleError('NO_CHANGE', 'التصحيح يجب أن يقلّل العدد');
  if (checkedInFor(orig.guestId) + delta < 0) throw new RuleError('NEGATIVE', 'لا يمكن أن يصبح الحضور سالباً');
  s.seq.tx += 1;
  const rev: Tx = { id: uuid(), code: `TX-${s.seq.tx}`, guestId: orig.guestId, qrId: null, kind: 'reversal', count: delta, method: 'correction', employeeId: actor.user.id, status: 'valid',
    countsTowardCapacity: orig.countsTowardCapacity, idempotencyKey: uuid(), reason: reason.trim(), reversesId: orig.id, device: 'Web', at: nowIso() };
  s.tx.push(rev);
  orig.status = target === 0 ? 'reversed' : 'corrected';
  logActivity(actor.user.id, full ? 'checkin.undo' : 'attendance.correct', 'attendance', 'tx', rev.code, { reverses: orig.code, count: delta, reason: reason.trim() });
  return rev;
}

// ---------------------------------------------------------------- roles & staff
export function saveRolePermissions(actor: Session, roleId: string, perms: string[], meta: { nameAr?: string; description?: string } = {}) {
  const s = db();
  const role = s.roles.find((r) => r.id === roleId);
  if (!role) throw new RuleError('NOT_FOUND', 'الدور غير موجود');
  if (role.isOwner) throw new RuleError('OWNER_LOCKED', 'دور المالك محمي ولا يمكن تعديله');
  if (!actor.isOwner && actor.user.roleId === roleId) throw new RuleError('SELF_ELEVATION', 'لا يمكنك تعديل صلاحيات دورك');
  if (!actor.isOwner) {
    const gain = perms.filter((p) => !actor.permissions.has(p));
    if (gain.length) throw new RuleError('GRANT_BEYOND_OWN', 'لا يمكنك منح صلاحيات لا تملكها');
  }
  const before = [...role.permissions];
  role.permissions = [...new Set(perms)];
  if (meta.nameAr) role.nameAr = meta.nameAr;
  if (meta.description !== undefined) role.description = meta.description;
  logActivity(actor.user.id, 'roles.update', 'roles', 'role', roleId, { added: role.permissions.filter((p) => !before.includes(p)), removed: before.filter((p) => !role.permissions.includes(p)) });
}

export function createRole(actor: Session, nameAr: string, description: string) {
  const id = `role-${uuid().slice(0, 8)}`;
  db().roles.push({ id, nameAr, nameEn: nameAr, description, color: '#8E6FA8', isOwner: false, isSystem: false, archived: false, permissions: ['profile.view', 'profile.edit'] });
  logActivity(actor.user.id, 'roles.create', 'roles', 'role', id, { name: nameAr });
  return id;
}

export function setUserStatus(actor: Session, userId: string, status: 'active' | 'suspended') {
  const s = db();
  const u = s.users.find((x) => x.id === userId);
  if (!u) throw new RuleError('NOT_FOUND', 'المستخدم غير موجود');
  if (u.id === actor.user.id) throw new RuleError('SELF', 'لا يمكنك إيقاف حسابك');
  const ownerRole = s.roles.find((r) => r.isOwner)!;
  if (status !== 'active' && u.roleId === ownerRole.id && s.users.filter((x) => x.roleId === ownerRole.id && x.status === 'active').length <= 1)
    throw new RuleError('LAST_OWNER', 'لا يمكن إيقاف آخر مالك فعّال');
  u.status = status;
  u.online = status === 'active' ? u.online : false;
  logActivity(actor.user.id, status === 'active' ? 'staff.reactivate' : 'staff.suspend', 'staff', 'user', userId, { sessionsRevoked: status !== 'active' });
}

export function createStaff(actor: Session, input: { fullName: string; username: string; email: string; phone: string; roleId: string; entrance: string; notes: string }) {
  const s = db();
  if (s.users.some((u) => u.username.toLowerCase() === input.username.toLowerCase())) throw new RuleError('USERNAME_TAKEN', 'اسم المستخدم مستخدم مسبقاً');
  if (input.email && s.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) throw new RuleError('EMAIL_TAKEN', 'البريد مستخدم مسبقاً');
  const role = s.roles.find((r) => r.id === input.roleId);
  if (!role) throw new RuleError('ROLE', 'الدور غير موجود');
  if (role.isOwner && !actor.isOwner) throw new RuleError('SELF_ELEVATION', 'فقط المالك يستطيع تعيين مالك');
  const id = `u-${uuid().slice(0, 8)}`;
  s.users.push({ id, ...input, status: 'active', locale: 'ar', createdAt: nowIso(), lastActiveAt: null, online: false });
  logActivity(actor.user.id, 'staff.create', 'staff', 'user', id, { role: role.id });
  return id;
}

export function changeUserRole(actor: Session, userId: string, roleId: string) {
  const s = db();
  const u = s.users.find((x) => x.id === userId);
  if (!u) throw new RuleError('NOT_FOUND', 'المستخدم غير موجود');
  if (u.id === actor.user.id) throw new RuleError('SELF_ELEVATION', 'لا يمكنك تغيير دورك');
  const ownerRole = s.roles.find((r) => r.isOwner)!;
  if ((roleId === ownerRole.id || u.roleId === ownerRole.id) && !actor.isOwner) throw new RuleError('OWNER_ONLY', 'فقط المالك يستطيع ذلك');
  if (u.roleId === ownerRole.id && roleId !== ownerRole.id && s.users.filter((x) => x.roleId === ownerRole.id && x.status === 'active').length <= 1)
    throw new RuleError('LAST_OWNER', 'لا يمكن تخفيض آخر مالك فعّال');
  u.roleId = roleId;
  logActivity(actor.user.id, 'staff.role_changed', 'staff', 'user', userId, { role: roleId });
}
