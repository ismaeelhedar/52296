// Browser-only: draws the invitation card (with the guest's QR) on a canvas and returns a PNG.
import QRCode from 'qrcode';
import { personsAr, type CardData, type PreviewInputs } from '@/lib/invite';
import { themeOf, type CardDesign, type Theme } from '@/lib/theme';

const W = 1080;
const H = 1660;
const NAVY = '#141B2D';
const SANS = '"IBM Plex Sans Arabic", system-ui, sans-serif';
const SERIF = 'Amiri, serif';
const RUQAA = '"Aref Ruqaa", Amiri, serif';

type Ctx = CanvasRenderingContext2D;

function roundRect(x: Ctx, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(l + r, t);
  x.arcTo(l + w, t, l + w, t + h, r);
  x.arcTo(l + w, t + h, l, t + h, r);
  x.arcTo(l, t + h, l, t, r);
  x.arcTo(l, t, l + w, t, r);
  x.closePath();
}

/** shrink the font until the text fits */
function fit(x: Ctx, text: string, weight: string, size: number, family: string, max: number) {
  let s = size;
  x.font = `${weight} ${s}px ${family}`;
  while (x.measureText(text).width > max && s > 18) { s -= 2; x.font = `${weight} ${s}px ${family}`; }
}

function diamond(x: Ctx, cx: number, cy: number, r: number) {
  x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath();
}

async function fonts() {
  if (!document.fonts) return;
  await Promise.all(['700 100px Amiri', '400 90px "Aref Ruqaa"', `500 34px ${SANS}`, `700 50px ${SANS}`].map((f) => document.fonts.load(f, 'اسماعيل & غالية').catch(() => null)));
}

/** a gold sprig: curved stem, leaves, and a small five-petal flower at its tip */
function sprig(x: Ctx, ox: number, oy: number, rot: number, scale: number, color: string, fx = 1, fy = 1) {
  x.save(); x.translate(ox, oy); x.scale(scale * fx, scale * fy); x.rotate(rot);
  x.strokeStyle = color; x.fillStyle = color; x.lineWidth = 2.2; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(110, -18, 210, 40); x.stroke();
  const leaf = (t: number, side: 1 | -1, len: number) => {
    const px = 2 * (1 - t) * t * 110 + t * t * 210;
    const py = 2 * (1 - t) * t * -18 + t * t * 40;
    const ang = Math.atan2(2 * (1 - t) * -18 + 2 * t * (40 + 18), 2 * (1 - t) * 110 + 2 * t * (210 - 110));
    x.save(); x.translate(px, py); x.rotate(ang + side * 0.75);
    x.beginPath(); x.ellipse(len / 2, 0, len / 2, len / 5.5, 0, 0, Math.PI * 2); x.globalAlpha = 0.85; x.fill(); x.restore();
  };
  [0.15, 0.3, 0.45, 0.6, 0.75].forEach((t, i) => { leaf(t, 1, 34 - i * 3); leaf(t + 0.07, -1, 30 - i * 3); });
  // flower
  x.save(); x.translate(214, 42);
  for (let k = 0; k < 5; k++) { x.rotate((Math.PI * 2) / 5); x.beginPath(); x.ellipse(0, -11, 7, 11, 0, 0, Math.PI * 2); x.globalAlpha = 0.9; x.fill(); }
  x.globalAlpha = 1; x.fillStyle = color; x.beginPath(); x.arc(0, 0, 4, 0, Math.PI * 2); x.fill(); x.restore();
  // bud
  x.beginPath(); x.arc(120, -12, 6, 0, Math.PI * 2); x.globalAlpha = 0.8; x.fill();
  x.restore();
}

/** background, pattern and frame for a design */
function backdrop(x: Ctx, w: number, h: number, t: Theme, design: CardDesign, inset: number) {
  const c = t.card;
  const bg = x.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, c.bg1); bg.addColorStop(1, c.bg2);
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (design === 'classic') {
    x.strokeStyle = c.lattice; x.lineWidth = 1.5;
    for (let yy = 0; yy < h; yy += 72) for (let xx = (yy / 72) % 2 ? 36 : 0; xx < w; xx += 72) { diamond(x, xx, yy, 18); x.stroke(); }
  }
  if (design === 'minimal') {
    x.strokeStyle = c.frame + '0.55)'; x.lineWidth = 2; roundRect(x, inset + 14, inset + 14, w - 2 * (inset + 14), h - 2 * (inset + 14), 8); x.stroke();
  } else {
    x.strokeStyle = c.frame + '0.6)'; x.lineWidth = 3; roundRect(x, inset, inset, w - 2 * inset, h - 2 * inset, 40); x.stroke();
    x.strokeStyle = c.frame + '0.22)'; x.lineWidth = 1.5; roundRect(x, inset + 18, inset + 18, w - 2 * (inset + 18), h - 2 * (inset + 18), 30); x.stroke();
  }
  if (design === 'floral') {
    const k = Math.min(w, h) / 1080;
    const col = c.accent;
    x.save(); x.globalAlpha = 0.9;
    sprig(x, inset + 28, inset + 40, 0.12, 1.05 * k, col);
    sprig(x, w - inset - 28, inset + 40, 0.12, 1.05 * k, col, -1, 1);
    sprig(x, inset + 28, h - inset - 40, 0.12, 1.05 * k, col, 1, -1);
    sprig(x, w - inset - 28, h - inset - 40, 0.12, 1.05 * k, col, -1, -1);
    x.restore();
  }
}

/** the uploaded image, or the monogram in a ring */
async function logo(x: Ctx, d: { image?: string | null; imageShape?: string; monogram: string }, cx: number, cy: number, r: number, t: Theme) {
  const c = t.card;
  const img = d.image ? await loadImage(d.image).catch(() => null) : null;
  if (img && d.imageShape === 'circle') {
    const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.clip();
    x.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s); x.restore();
    x.strokeStyle = c.accent; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, r + 2, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = c.frame + '0.35)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r + 14, 0, Math.PI * 2); x.stroke();
  } else if (img) {
    const box = r * 2.5;
    const s = Math.min(box / img.width, box / img.height);
    x.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2 - 4, img.width * s, img.height * s);
  } else {
    x.strokeStyle = c.accent; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = c.frame + '0.35)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r - 12, 0, Math.PI * 2); x.stroke();
    x.fillStyle = c.accent; fit(x, d.monogram, '400', r * 0.95, RUQAA, r * 1.6); x.textBaseline = 'middle'; x.fillText(d.monogram, cx, cy + 4);
    x.textBaseline = 'alphabetic';
  }
}

/** groom (right) & bride (left), the ampersand in the accent colour */
function names(x: Ctx, groom: string, bride: string, y: number, maxW: number, start: number, cx: number, t: Theme) {
  let size = start;
  const measure = () => {
    x.font = `700 ${size}px ${SERIF}`; const wg = x.measureText(groom).width; const wb = x.measureText(bride).width;
    x.font = `400 ${size}px ${RUQAA}`; return { wg, wb, wa: x.measureText('&').width, gap: size * 0.28 };
  };
  let m = measure();
  while (m.wg + m.wb + m.wa + 2 * m.gap > maxW && size > 40) { size -= 4; m = measure(); }
  const right = cx + (m.wg + m.wb + m.wa + 2 * m.gap) / 2;
  x.textAlign = 'right';
  x.fillStyle = t.card.title; x.font = `700 ${size}px ${SERIF}`; x.fillText(groom, right, y);
  x.fillStyle = t.card.accent; x.font = `400 ${size}px ${RUQAA}`; x.fillText('&', right - m.wg - m.gap, y);
  x.fillStyle = t.card.title; x.font = `700 ${size}px ${SERIF}`; x.fillText(bride, right - m.wg - m.gap - m.wa - m.gap, y);
  x.textAlign = 'center';
}

function ornament(x: Ctx, cx: number, y: number, t: Theme, design: CardDesign) {
  x.strokeStyle = t.card.accent; x.lineWidth = design === 'minimal' ? 1.5 : 2;
  const half = design === 'minimal' ? 90 : 170;
  x.beginPath(); x.moveTo(cx - half, y); x.lineTo(cx - 22, y); x.moveTo(cx + 22, y); x.lineTo(cx + half, y); x.stroke();
  x.fillStyle = t.card.accent;
  if (design === 'minimal') { x.beginPath(); x.arc(cx, y, 4, 0, Math.PI * 2); x.fill(); } else { diamond(x, cx, y, 9); x.fill(); }
}

export async function renderCard(d: CardData): Promise<Blob> {
  await fonts();
  const t = themeOf(d.theme);
  const design: CardDesign = d.design ?? 'classic';
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d')!;
  x.direction = 'rtl';
  x.textAlign = 'center';

  backdrop(x, W, H, t, design, 40);
  await logo(x, d, W / 2, 200, 90, t);

  x.fillStyle = t.card.accent; x.font = `500 32px ${SANS}`; x.fillText('دعوة حفل زفاف', W / 2, 352);
  names(x, d.groom, d.bride, 490, W - 200, 104, W / 2, t);
  ornament(x, W / 2, 556, t, design);

  x.fillStyle = t.card.text; fit(x, d.date, '500', 38, SANS, W - 220); x.fillText(d.date, W / 2, 626);
  const where = [d.time, d.venue].filter(Boolean).join('  ·  ');
  if (where) { x.fillStyle = t.card.sub; fit(x, where, '400', 32, SANS, W - 220); x.fillText(where, W / 2, 680); }

  // white panel with QR (always white: best for scanning)
  const pt = 734, ph = 700, pl = 150, pw = W - 300;
  if (t.card.light) { x.save(); x.shadowColor = 'rgba(60,45,20,0.12)'; x.shadowBlur = 30; x.shadowOffsetY = 8; }
  x.fillStyle = '#FFFFFF'; roundRect(x, pl, pt, pw, ph, design === 'minimal' ? 18 : 40); x.fill();
  if (t.card.light) x.restore();
  x.strokeStyle = t.card.frame + '0.8)'; x.lineWidth = 2; roundRect(x, pl + 14, pt + 14, pw - 28, ph - 28, design === 'minimal' ? 10 : 30); x.stroke();
  const q = document.createElement('canvas');
  await QRCode.toCanvas(q, d.payload, { errorCorrectionLevel: 'Q', margin: 1, width: 440, color: { dark: NAVY, light: '#FFFFFF' } });
  x.drawImage(q, W / 2 - 220, pt + 46, 440, 440);
  x.fillStyle = NAVY; fit(x, d.guestName, '700', 50, SANS, pw - 80); x.fillText(d.guestName, W / 2, pt + 560);
  x.fillStyle = t.gt; x.font = `500 34px ${SANS}`; x.fillText(`الدعوة لـ ${personsAr(d.allowed)}`, W / 2, pt + 618);
  x.fillStyle = '#8A8F9E'; x.font = '500 24px Inter, sans-serif'; x.direction = 'ltr'; x.fillText(d.code, W / 2, pt + 662); x.direction = 'rtl';

  if (d.note) { x.fillStyle = t.card.accent; fit(x, d.note, '600', 38, SANS, W - 260); x.fillText(d.note, W / 2, 1515); }
  x.fillStyle = t.card.sub; x.font = `400 28px ${SANS}`; x.fillText('يرجى إبراز الرمز عند الدخول', W / 2, 1572);

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/png'));
}

/** 1200×630 image for the WhatsApp/Telegram link preview (no QR, no guest data). */
export async function renderPreview(d: PreviewInputs): Promise<string> {
  await fonts();
  const t = themeOf(d.theme);
  const design: CardDesign = d.design ?? 'classic';
  const PW = 1200, PH = 630;
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  const x = c.getContext('2d')!;
  x.direction = 'rtl'; x.textAlign = 'center';
  backdrop(x, PW, PH, t, design === 'floral' ? 'classic' : design, 28);
  if (design === 'floral') {
    x.save(); x.globalAlpha = 0.9;
    sprig(x, 60, 66, 0.1, 0.8, t.card.accent); sprig(x, PW - 60, 66, 0.1, 0.8, t.card.accent, -1, 1);
    x.restore();
  }
  await logo(x, d, PW / 2, 150, 76, t);
  x.fillStyle = t.card.accent; x.font = `500 30px ${SANS}`; x.fillText('دعوة حفل زفاف', PW / 2, 286);
  names(x, d.groom, d.bride, 400, PW - 260, 112, PW / 2, t);
  ornament(x, PW / 2, 482, t, design);
  const line = [d.date, d.time, d.venue].filter(Boolean).join('  ·  ');
  x.fillStyle = t.card.text; fit(x, line, '500', 36, SANS, PW - 240); x.fillText(line, PW / 2, 548);
  return c.toDataURL('image/jpeg', 0.84);
}

/** 512×512 app icon for the phone home screen. */
export async function renderAppIcon(d: PreviewInputs): Promise<string> {
  await fonts();
  const t = themeOf(d.theme);
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const x = c.getContext('2d')!;
  x.direction = 'rtl'; x.textAlign = 'center';
  const bg = x.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, t.card.bg1); bg.addColorStop(1, t.card.bg2);
  x.fillStyle = bg; x.fillRect(0, 0, S, S);
  await logo(x, d, S / 2, S / 2, 150, t);
  return c.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
}

/** Resize an uploaded file in the browser: PNG when it has transparency (logos), JPEG otherwise (photos). */
export async function prepareUpload(file: File, max = 720): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    const x = c.getContext('2d')!;
    x.drawImage(img, 0, 0, c.width, c.height);
    const px = x.getImageData(0, 0, c.width, c.height).data;
    let alpha = false;
    for (let i = 3; i < px.length; i += 16) if (px[i] < 250) { alpha = true; break; }
    return alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9);
  } finally { URL.revokeObjectURL(url); }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Phone share sheet with the image attached (WhatsApp included). Returns false when the device can't share files. */
export async function shareCard(blob: Blob, name: string, text: string): Promise<'shared' | 'cancelled' | 'unsupported'> {
  const file = new File([blob], name, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (!nav.share || !nav.canShare?.({ files: [file] })) return 'unsupported';
  try { await nav.share({ files: [file], text }); return 'shared'; } catch { return 'cancelled'; }
}
