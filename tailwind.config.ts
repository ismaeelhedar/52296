import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // theme-aware: values come from CSS variables set per wedding theme (lib/theme.ts)
        midnight: 'rgb(var(--c-n950) / <alpha-value>)',
        navy: { 900: 'rgb(var(--c-n900) / <alpha-value>)', 800: 'rgb(var(--c-n800) / <alpha-value>)', 700: 'rgb(var(--c-n700) / <alpha-value>)', 600: 'rgb(var(--c-n700) / <alpha-value>)' },
        ivory: { DEFAULT: '#FBF8F1', 2: '#F6F1E6' },
        line: { DEFAULT: '#ECE4D3', 2: '#E2D8C3' },
        gold: { DEFAULT: 'rgb(var(--c-g) / <alpha-value>)', light: 'rgb(var(--c-g2) / <alpha-value>)', text: 'rgb(var(--c-gt) / <alpha-value>)', tint: 'rgb(var(--c-gl) / <alpha-value>)' },
        ink: { 900: '#141B2D', 600: '#4A5163', 500: '#6E7487' },
        ok: { DEFAULT: '#1F7A4D', bg: '#E5F2EA', text: '#1A6641' },
        warn: { DEFAULT: '#A86B00', bg: '#FBF1DE', text: '#7A5200', scan: '#F2C14E' },
        err: { DEFAULT: '#B23A3A', bg: '#FBECEC', text: '#8E2E2E' },
        act: { DEFAULT: '#2A3A66', bg: '#E6EAF3' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Amiri', 'serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
        num: ['Inter', '"IBM Plex Sans Arabic"', 'sans-serif'],
        crest: ['"Aref Ruqaa"', 'serif'],
      },
      borderRadius: { xl2: '18px', '3xl': '24px' },
    },
  },
  plugins: [],
};
export default config;
