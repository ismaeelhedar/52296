import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { firstAllowedPath } from '@/lib/permissions';
import { databaseMissing, db, loadStore } from '@/lib/store';
import { fmtFullDate } from '@/lib/format';
import { WeddingPage } from '@/components/landing/wedding-page';

export const dynamic = 'force-dynamic';

async function settings() {
  if (databaseMissing) return null;
  await loadStore();
  return db().settings;
}

export async function generateMetadata(): Promise<Metadata> {
  const s = await settings();
  if (!s?.landing.enabled) return {};
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const base = `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  const title = `حفل زفاف ${s.groomName.split(' ')[0]} و${s.brideName.split(' ')[0]}`;
  const description = `${fmtFullDate(s.date)} · ${s.landing.welcome}`;
  const image = s.ogImageVer ? `${base}/api/og-image?v=${s.ogImageVer}` : undefined;
  return {
    title: { absolute: title }, description, metadataBase: new URL(base),
    openGraph: { type: 'website', locale: 'ar_SY', title, description, ...(image ? { images: [{ url: image, width: 1200, height: 630 }] } : {}) },
  };
}

export default async function Home() {
  const s = await settings();
  if (!s || !s.landing.enabled) {
    const se = await getSession();
    redirect(se ? firstAllowedPath(se.permissions) : '/login');
  }
  return <WeddingPage s={s} />;
}
