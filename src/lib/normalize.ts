/** Name normalization for search and duplicate detection (mirrors public.normalize_name in SQL). */
export function normalizeName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[ً-ْٰ]/g, '') // tashkeel
    .replace(/ـ/g, '') // tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}

/** Phone normalization to E.164 for Syria by default. Production: use libphonenumber-js with DEFAULT_PHONE_COUNTRY. */
export function normalizePhone(input: string, country = 'SY'): string {
  const digits = input.replace(/[^\d+]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!digits) return '';
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return '+' + digits.slice(2);
  if (country === 'SY' && digits.startsWith('0')) return '+963' + digits.slice(1);
  if (country === 'SY' && /^963\d{9}$/.test(digits)) return '+' + digits;
  if (country === 'SY' && /^9\d{8}$/.test(digits)) return '+963' + digits; // Excel drops the leading 0
  return digits;
}

/** "+963944551220" → "0944 551 220" for display; other countries stay as they are. */
export function displayPhone(input: string): string {
  const n = normalizePhone(input);
  const m = /^\+963(\d{3})(\d{3})(\d{3})$/.exec(n);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : input.trim();
}

export function isValidPhone(input: string): boolean {
  const n = normalizePhone(input);
  return /^\+\d{9,15}$/.test(n);
}

/** Bigram (Dice) similarity 0..1 for "similar name" duplicate hints (pg_trgm in production). */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const t = ` ${normalizeName(s)} `;
    const m = new Map<string, number>();
    for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const A = grams(a), B = grams(b);
  let inter = 0, total = 0;
  A.forEach((v, k) => { inter += Math.min(v, B.get(k) ?? 0); total += v; });
  B.forEach((v) => { total += v; });
  return total ? (2 * inter) / total : 0;
}

/** Prevent CSV formula injection when exporting. */
export function csvCell(v: unknown): string {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
