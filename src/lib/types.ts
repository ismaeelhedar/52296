export type Locale = 'ar' | 'en';

export type AccountStatus = 'active' | 'suspended' | 'deactivated';
export type QrStatus = 'active' | 'revoked' | 'replaced' | 'expired';
/** Displayed invitation/QR status, derived in one place (see lib/derive.ts) */
export type DisplayQrStatus = 'none' | 'active' | 'partial' | 'used' | 'revoked' | 'expired';
export type CheckinMethod = 'qr' | 'manual' | 'override' | 'correction';
export type TxKind = 'checkin' | 'reversal';
export type TxStatus = 'valid' | 'corrected' | 'reversed';

export interface Role {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  color: string;
  isOwner: boolean;
  isSystem: boolean;
  archived: boolean;
  permissions: string[];
}

export interface User {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  roleId: string;
  status: AccountStatus;
  entrance: string;
  locale: Locale;
  notes: string;
  createdAt: string;
  lastActiveAt: string | null;
  online: boolean;
}

export interface Category {
  id: string;
  nameAr: string;
  nameEn: string;
  color: string;
  sort: number;
  archived: boolean;
}

export interface Guest {
  id: string;
  code: string;
  fullName: string;
  normalizedName: string;
  phone: string;
  normalizedPhone: string;
  categoryId: string;
  allowed: number;
  notes: string;
  internalRef: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  /** when the invitation was sent (WhatsApp); null/undefined = not sent yet */
  invitedAt?: string | null;
  /** when the friendly reminder was sent */
  remindedAt?: string | null;
  /** when the thank-you message was sent (after the wedding) */
  thankedAt?: string | null;
}

export interface QrCode {
  id: string;
  guestId: string;
  tokenHash: string;
  status: QrStatus;
  generatedBy: string;
  generatedAt: string;
  revokedBy: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  expiresAt: string | null;
  replacedBy: string | null;
  /** The token itself, kept while the code is active so the invitation card/link can be sent again.
   *  Deleted on revoke/regenerate. Scans are verified against tokenHash only. */
  demoPlainToken?: string;
}

export type QrEventType =
  | 'generated' | 'downloaded' | 'regenerated' | 'revoked' | 'expired'
  | 'scan_success' | 'scan_duplicate' | 'scan_invalid' | 'scan_revoked' | 'scan_expired';

export interface QrEvent {
  id: string;
  qrId: string | null;
  actorId: string;
  type: QrEventType;
  at: string;
  meta: Record<string, unknown>;
}

export interface Tx {
  id: string;
  code: string;
  guestId: string;
  qrId: string | null;
  kind: TxKind;
  count: number;
  method: CheckinMethod;
  employeeId: string;
  status: TxStatus;
  countsTowardCapacity: boolean;
  idempotencyKey: string;
  reason: string | null;
  reversesId: string | null;
  device: string;
  at: string;
}

export interface Activity {
  id: string;
  actorId: string;
  action: string;
  module: string;
  entity: string;
  entityId: string;
  meta: Record<string, unknown>;
  at: string;
}

export interface Settings {
  weddingName: string;
  groomName: string;
  brideName: string;
  monogram: string;
  date: string; // ISO date
  time: string; // HH:mm
  timezone: string;
  venueName: string;
  venueAddress: string;
  defaultLocale: Locale;
  partialAttendance: boolean;
  manualSearch: boolean;
  autoReturn: boolean;
  autoReturnSeconds: number;
  haptics: boolean;
  overridePolicy: boolean;
  recentCount: number;
  maxAllowed: number;
  qrExpiry: boolean;
  qrExpiresAt: string | null;
  duplicateBehaviour: 'warn' | 'reject';
  /** line printed on the invitation card, e.g. "الحفل خاص بالسيدات" */
  cardNote: string;
  /** uploaded image shown on the card instead of the monogram; 0 = none, otherwise a version for cache-busting */
  cardImageVer: number;
  cardImageShape: 'contain' | 'circle';
  /** link-preview image (WhatsApp): version for cache-busting, and the inputs it was drawn from */
  ogImageVer: number;
  /** wedding colours and invitation card layout (lib/theme.ts) */
  theme: 'navy' | 'rose' | 'emerald' | 'ivory';
  cardDesign: 'classic' | 'minimal' | 'floral';
  /** phone home-screen icon version (drawn in the browser like the link preview) */
  appIconVer: number;
  /** «ابدأ من هون» checklist */
  rehearsalDone: boolean;
  onboardingHidden: boolean;
  /** public wedding page at / */
  landing: Landing;
  ogSig: string;
  /** WhatsApp message template with {placeholders} */
  inviteMessage: string;
  /** friendly "we're waiting for you" reminder template */
  reminderMessage: string;
  /** thank-you message after the wedding (attendees only) */
  thanksMessage: string;
}

export interface Landing {
  enabled: boolean;
  welcome: string;      // short message under the names
  story: string;        // optional «قصتنا»
  schedule: string;     // lines: "7:30 مساءً | استقبال الضيوف"
  notes: string;        // lines: dress code, no kids, ...
  closing: string;
  /** venue name/address/map are shown only when true (privacy: the hall is otherwise only on personal cards) */
  showVenue: boolean;
  mapUrl: string;
  showCountdown: boolean;
  heroVer: number;      // hero photo version (0 = use card image / monogram)
  gallery: number[];    // versions of gallery photos (asset keys landing-g-<version>)
  /** opening envelope before the page */
  envelope: boolean;
  /** background music: version (0 = none), plays from the start (after the envelope tap) unless the guest turns it off */
  musicVer: number;
  musicName: string;
  musicAuto: boolean;
}

export interface Session {
  user: User;
  role: Role;
  permissions: Set<string>;
  isOwner: boolean;
}

export type ScanResult =
  | {
      status: 'valid' | 'fully_used';
      qrId: string;
      guest: { id: string; name: string; code: string; category: string };
      allowed: number;
      checkedIn: number;
      remaining: number;
      last?: { at: string; employee: string; method: CheckinMethod; count: number };
    }
  | { status: 'revoked' | 'expired' | 'replaced' | 'archived' | 'invalid'; guest?: { name: string; code: string; category: string }; revokedAt?: string | null; revokedBy?: string };

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string; code?: string };
