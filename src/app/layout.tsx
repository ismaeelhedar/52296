import type { Metadata, Viewport } from 'next';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import '@fontsource/aref-ruqaa/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import './globals.css';
import { getLocale } from '@/lib/session';
import { dirOf } from '@/lib/i18n';
import { Toaster } from '@/components/client';
import { databaseMissing, db, loadStore } from '@/lib/store';
import { themeOf, themeVars } from '@/lib/theme';

export async function generateMetadata(): Promise<Metadata> {
  const st = databaseMissing ? null : (await loadStore(), db().settings);
  const short = st ? `${st.groomName.split(' ')[0]} و${st.brideName.split(' ')[0]}` : 'الضيوف';
  return {
    title: { default: 'لوحة إدارة ضيوف الحفل', template: '%s · لوحة إدارة الضيوف' },
    description: 'إدارة الضيوف والدعوات ورموز QR وتسجيل الحضور',
    robots: { index: false, follow: false },
    // home-screen app (see app/manifest.ts)
    appleWebApp: { capable: true, title: short, statusBarStyle: 'black-translucent' },
    icons: { icon: st?.appIconVer ? `/api/app-icon?v=${st.appIconVer}` : '/icon-default.png', apple: st?.appIconVer ? `/api/app-icon?v=${st.appIconVer}` : '/icon-default.png' },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const theme = themeOf(databaseMissing ? 'navy' : (await loadStore(), db().settings.theme));
  // viewportFit cover: the app draws under the iPhone notch/home bar (safe-area padding handles it)
  return { themeColor: theme.n900, width: 'device-width', initialScale: 1, viewportFit: 'cover' };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const theme = themeOf(databaseMissing ? 'navy' : (await loadStore(), db().settings.theme));
  return (
    <html lang={locale} dir={dirOf(locale)} data-theme={theme.id} style={themeVars(theme) as React.CSSProperties}>
      <body>{databaseMissing ? <DatabaseMissing /> : <Toaster>{children}</Toaster>}</body>
    </html>
  );
}

function DatabaseMissing() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-ivory">
      <div className="card max-w-[560px] flex flex-col gap-4 text-[15px] leading-8">
        <h1 className="disp text-[30px]">قاعدة البيانات غير مربوطة</h1>
        <p className="text-ink-600">التطبيق متوقف حتى لا تضيع البيانات وتسجيلات الدخول. اربط قاعدة بيانات مرة واحدة:</p>
        <ol className="list-decimal ps-6 text-ink-700">
          <li>Vercel ← المشروع ← <b>Storage</b> ← <b>Create Database</b> ← <b>Neon</b></li>
          <li>المنطقة <b dir="ltr">Washington, D.C. (iad1)</b> ← <b>Create</b> ← <b>Connect</b> لكل البيئات</li>
          <li><b>Deployments</b> ← آخر نشر ← <b>Redeploy</b></li>
        </ol>
        <p className="hint" dir="ltr">DATABASE_URL / POSTGRES_URL is not set</p>
      </div>
    </main>
  );
}
