/** Wedding colour themes: one source for the app UI (CSS variables), the card, the link preview and the guest page. */

export type ThemeId = 'navy' | 'rose' | 'emerald' | 'ivory';
export type CardDesign = 'classic' | 'minimal' | 'floral';

export interface Theme {
  id: ThemeId;
  nameAr: string;
  /** app surfaces (sidebar, dark cards, primary buttons) and accent */
  n950: string; n900: string; n800: string; n700: string;
  g: string; g2: string; gt: string; gl: string;
  /** invitation card / guest page */
  card: { bg1: string; bg2: string; accent: string; title: string; text: string; sub: string; frame: string; lattice: string; light: boolean };
}

export const THEMES: Record<ThemeId, Theme> = {
  navy: {
    id: 'navy', nameAr: 'كحلي وذهبي',
    n950: '#0E1322', n900: '#141B2D', n800: '#1D2540', n700: '#2A3352', g: '#C8A96A', g2: '#E6D3A6', gt: '#8A6A2F', gl: '#F7EFDC',
    card: { bg1: '#1B2440', bg2: '#0E1322', accent: '#C8A96A', title: '#FBF8F1', text: '#E4DED0', sub: '#B9BDC9', frame: 'rgba(200,169,106,', lattice: 'rgba(200,169,106,0.06)', light: false },
  },
  rose: {
    id: 'rose', nameAr: 'زهري وذهبي',
    n950: '#24111B', n900: '#3B1D2C', n800: '#4C2739', n700: '#5F3248', g: '#D6B07C', g2: '#EED6C2', gt: '#8C5A3C', gl: '#F9ECE4',
    card: { bg1: '#55293D', bg2: '#2A1420', accent: '#E0BC88', title: '#FFF6F0', text: '#F1DCD6', sub: '#D3B4B4', frame: 'rgba(224,188,136,', lattice: 'rgba(224,188,136,0.07)', light: false },
  },
  emerald: {
    id: 'emerald', nameAr: 'زمردي وذهبي',
    n950: '#06211C', n900: '#0D3A32', n800: '#144A40', n700: '#1D5C50', g: '#CDAA62', g2: '#E8D6A8', gt: '#7D6328', gl: '#F3EEDB',
    card: { bg1: '#14503F', bg2: '#06211C', accent: '#D4B26C', title: '#FBF8F1', text: '#DDE6DF', sub: '#A9C1B8', frame: 'rgba(212,178,108,', lattice: 'rgba(212,178,108,0.07)', light: false },
  },
  ivory: {
    id: 'ivory', nameAr: 'أبيض وذهبي',
    n950: '#221E18', n900: '#2F2A22', n800: '#3D362C', n700: '#4D4538', g: '#B8955A', g2: '#E3CFA4', gt: '#7F6029', gl: '#F6EEDD',
    card: { bg1: '#FFFDF8', bg2: '#F3EADA', accent: '#A9864A', title: '#2F2A22', text: '#4A4337', sub: '#7A6F5E', frame: 'rgba(169,134,74,', lattice: 'rgba(169,134,74,0.09)', light: true },
  },
};

export const DESIGNS: { id: CardDesign; nameAr: string; desc: string }[] = [
  { id: 'classic', nameAr: 'كلاسيكي', desc: 'زخرفة خفيفة وإطار مزدوج' },
  { id: 'minimal', nameAr: 'بسيط', desc: 'نظيف بإطار رفيع' },
  { id: 'floral', nameAr: 'ورود', desc: 'أغصان ورد في الزوايا' },
];

export const themeOf = (id: string | undefined): Theme => THEMES[(id as ThemeId) in THEMES ? (id as ThemeId) : 'navy'];

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};

/** CSS variables for <html style>: the app (sidebar, buttons, accents) follows the chosen theme. */
export function themeVars(t: Theme): Record<string, string> {
  const damask = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='%23${t.g.slice(1)}' stroke-opacity='0.09' stroke-width='1'%3E%3Cpath d='M32 6c6 8 6 16 0 22-6-6-6-14 0-22zM32 58c6-8 6-16 0-22-6 6-6 14 0 22zM6 32c8-6 16-6 22 0-6 6-14 6-22 0zM58 32c-8-6-16-6-22 0 6 6 14 6 22 0z'/%3E%3Ccircle cx='32' cy='32' r='3'/%3E%3C/g%3E%3C/svg%3E")`;
  return {
    '--c-n950': rgb(t.n950), '--c-n900': rgb(t.n900), '--c-n800': rgb(t.n800), '--c-n700': rgb(t.n700),
    '--c-g': rgb(t.g), '--c-g2': rgb(t.g2), '--c-gt': rgb(t.gt), '--c-gl': rgb(t.gl),
    '--damask': damask,
  };
}
