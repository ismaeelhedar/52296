import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import clsx from 'clsx';
import type { DisplayQrStatus } from '@/lib/types';
import { QR_LABEL, initial, tintFor } from '@/lib/format';

export function Badge({ children, tone = 'mu', dot = true, className }: { children: ReactNode; tone?: 'ok' | 'wa' | 'er' | 'in' | 'mu' | 'dk' | 'gd'; dot?: boolean; className?: string }) {
  return <span className={clsx('badge', `b-${tone}`, className)}>{dot && <i />}{children}</span>;
}

export function QrBadge({ status }: { status: DisplayQrStatus }) {
  const l = QR_LABEL[status];
  return <span className={clsx('badge', l.cls)}><i />{l.ar}</span>;
}

export function Avatar({ name, id, size = 36, gold = false }: { name: string; id: string; size?: number; gold?: boolean }) {
  const [bg, fg] = gold ? ['var(--g)', 'var(--n900)'] : tintFor(id);
  return (
    <span className="inline-flex items-center justify-center rounded-full font-semibold flex-none" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.4 }} aria-hidden>
      {initial(name)}
    </span>
  );
}

export function PageHead({ crumbs, title, desc, actions }: { crumbs: string[]; title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <nav aria-label="breadcrumb" className="hidden lg:flex items-center gap-1.5 text-[12.5px] text-ink-500">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1.5">{i > 0 && <ChevronLeft size={14} className="rtl:rotate-0 ltr:rotate-180" />}{c}</span>
          ))}
        </nav>
        <h1 className="disp text-[28px] lg:text-[34px] leading-tight mt-0.5">{title}</h1>
        {desc && <p className="text-ink-600 text-sm mt-0.5">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Card({ title, sub, action, children, className, dark }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <section className={clsx('card', dark && 'card-dark', className)}>
      {(title || action) && (
        <div className="card-h">
          <div>{title && <h3>{title}</h3>}{sub && <small>{sub}</small>}</div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Progress({ value, color = '#1F7A4D', h = 8, track }: { value: number; color?: string; h?: number; track?: string }) {
  return (
    <div className="prog" style={{ height: h, background: track }} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color }} />
    </div>
  );
}

export function Bars({ data, height = 170, highlight, color = 'var(--n800)' }: { data: { label: string; value: number }[]; height?: number; highlight?: string; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = highlight ?? data.reduce((a, b) => (b.value > a.value ? b : a), data[0] ?? { label: '', value: 0 }).label;
  return (
    <div role="img" aria-label={`مخطط أعمدة، الذروة ${peak}`}>
      <div className="flex items-end gap-2 border-b border-line pt-4" style={{ height, direction: 'ltr' }}>
        {data.map((d) => (
          <div key={d.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
            <span className="num text-[11px] text-ink-600">{d.value}</span>
            <div className="w-full rounded-t-[7px] rounded-b-[3px]" style={{ height: `${(d.value / max) * (height - 30)}px`, background: d.label === peak ? 'var(--g)' : color }} />
          </div>
        ))}
      </div>
      <div className="flex gap-2 mt-1.5" style={{ direction: 'ltr' }}>
        {data.map((d) => <span key={d.label} className="num flex-1 text-center text-[11px] text-ink-500">{d.label}</span>)}
      </div>
    </div>
  );
}

export function Donut({ pct, size = 150, color = '#1F7A4D', track = '#EFE8D9', label, sub, inner = '#fff' }: { pct: number; size?: number; color?: string; track?: string; label: string; sub?: string; inner?: string }) {
  return (
    <div className="rounded-full flex items-center justify-center flex-none" style={{ width: size, height: size, background: `conic-gradient(${color} 0 ${pct}%, ${track} ${pct}% 100%)` }} role="img" aria-label={`${label} ${sub ?? ''}`}>
      <div className="rounded-full flex flex-col items-center justify-center" style={{ width: size * 0.74, height: size * 0.74, background: inner }}>
        <b className="num leading-none" style={{ fontSize: size * 0.19 }}>{label}</b>
        {sub && <span className="text-xs text-ink-500 mt-1">{sub}</span>}
      </div>
    </div>
  );
}

export function AreaChart({ values, labels, height = 150, color = 'var(--g)' }: { values: number[]; labels: string[]; height?: number; color?: string }) {
  const w = 600, max = Math.max(1, ...values), n = Math.max(2, values.length);
  const pts = values.map((v, i) => [(i * w) / (n - 1), height - 10 - (v / max) * (height - 26)]);
  const d = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
  return (
    <div style={{ direction: 'ltr' }}>
      <svg width="100%" height={height} viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" role="img" aria-label="منحنى الوصول">
        <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0, 1, 2, 3].map((k) => <line key={k} x1="0" x2={w} y1={height - 10 - (k * (height - 26)) / 3} y2={height - 10 - (k * (height - 26)) / 3} stroke="#EFE8D9" />)}
        {values.length > 1 && <><path d={`${d} L${w} ${height - 10} L0 ${height - 10} Z`} fill="url(#ag)" /><path d={d} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></>}
      </svg>
      <div className="flex justify-between text-[11px] text-ink-500 num">{labels.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  );
}

export function Crest({ size = 44, dark = true, text = 'ا&غ' }: { size?: number; dark?: boolean; text?: string }) {
  const bg = dark ? 'var(--n900)' : '#FBF8F1';
  return (
    <span className="crest" style={{ width: size, height: size, background: bg, boxShadow: `inset 0 0 0 3px ${bg}, inset 0 0 0 4px rgb(var(--c-g) / 0.40)` }} aria-hidden>
      <span style={{ fontSize: size * 0.36 }}>{text}</span>
    </span>
  );
}

export function Sprig({ width = 220, color = 'var(--g)', opacity = 1, className }: { width?: number; color?: string; opacity?: number; className?: string }) {
  const pts: [number, number, number][] = [[30, 92, -30], [52, 78, -40], [76, 66, -45], [100, 56, -50], [124, 48, -55], [148, 42, -60], [172, 38, -62]];
  return (
    <svg width={width} height={width * 0.55} viewBox="0 0 200 110" aria-hidden className={className} style={{ opacity }}>
      <g fill="none" stroke={color} strokeWidth="1.2" strokeLinecap="round">
        <path d="M8 104 C 50 80, 110 50, 196 34" />
        {pts.map(([x, y, a], i) => {
          const s = 1 - i * 0.07;
          return (
            <g key={i}>
              <ellipse cx={x} cy={y - 9 * s} rx={4.2 * s} ry={10 * s} transform={`rotate(${a + 70} ${x} ${y})`} />
              <ellipse cx={x + 4} cy={y + 9 * s} rx={4 * s} ry={9 * s} transform={`rotate(${a - 60} ${x} ${y})`} />
            </g>
          );
        })}
        <circle cx="192" cy="34" r="2.6" fill={color} /><circle cx="182" cy="28" r="1.6" fill={color} />
      </g>
    </svg>
  );
}

export function DividerOrn({ color = 'var(--g)', width = 160 }: { color?: string; width?: number }) {
  return (
    <svg width={width} height="12" viewBox="0 0 160 12" aria-hidden>
      <g stroke={color} fill="none"><path d="M0 6h66M94 6h66" /><path d="M80 1l5 5-5 5-5-5z" fill={color} /><circle cx="70" cy="6" r="1.5" fill={color} /><circle cx="90" cy="6" r="1.5" fill={color} /></g>
    </svg>
  );
}

export function EmptyState({ icon, title, desc, action }: { icon: ReactNode; title: string; desc: string; action?: ReactNode }) {
  return (
    <div className="relative flex flex-col items-center justify-center text-center gap-3 py-14 px-6 overflow-hidden">
      <Sprig width={150} className="absolute top-3 start-3 opacity-40" />
      <Sprig width={150} className="absolute bottom-3 end-3 rotate-180 opacity-40" />
      <div className="w-[84px] h-[84px] rounded-full bg-gold-tint text-gold-text flex items-center justify-center" style={{ boxShadow: '0 0 0 10px #fff, 0 0 0 11px var(--line)' }}>{icon}</div>
      <h2 className="disp text-[26px] mt-2">{title}</h2>
      <p className="text-ink-600 max-w-md leading-7">{desc}</p>
      {action && <div className="flex flex-wrap justify-center gap-2.5 mt-1">{action}</div>}
    </div>
  );
}

export function CatDot({ color, name }: { color: string; name: string }) {
  return <span className="inline-flex items-center gap-1.5 text-[13px]"><i className="w-2 h-2 rounded-[2px]" style={{ background: color }} />{name}</span>;
}

export function AttCell({ allowed, checked }: { allowed: number; checked: number }) {
  if (checked === 0) return <span className="text-ink-500 text-[12.5px]">لم يصل أحد</span>;
  return (
    <div className="flex items-center gap-2">
      <div className="w-[70px]"><Progress value={(checked / allowed) * 100} h={6} color={checked >= allowed ? '#1F7A4D' : '#A86B00'} /></div>
      <span className="num text-[12.5px]"><b>{checked}</b>/{allowed}</span>
    </div>
  );
}

export function LinkBtn({ href, children, variant = 'sec', className }: { href: string; children: ReactNode; variant?: 'pri' | 'sec' | 'gold' | 'ghost' | 'dan'; className?: string }) {
  return <Link href={href} className={clsx('btn', `btn-${variant}`, className)}>{children}</Link>;
}
