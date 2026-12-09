import type { MetadataRoute } from 'next';
import { databaseMissing, db, mutate } from '@/lib/store';
import { themeOf } from '@/lib/theme';

/** Lets staff add the app to their phone's home screen; it opens full screen like an app. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = databaseMissing ? null : await mutate(async () => db().settings);
  const t = themeOf(s?.theme);
  const name = s ? `زفاف ${s.groomName.split(' ')[0]} و${s.brideName.split(' ')[0]}` : 'لوحة الضيوف';
  const icon = s?.appIconVer ? `/api/app-icon?v=${s.appIconVer}` : '/icon-default.png';
  return {
    name, short_name: name, description: 'إدارة الضيوف وتسجيل الدخول على الباب',
    start_url: '/app', scope: '/', display: 'standalone', orientation: 'portrait',
    background_color: t.n900, theme_color: t.n900, dir: 'rtl', lang: 'ar',
    icons: [
      { src: icon, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: icon, sizes: '192x192', type: 'image/png', purpose: 'any' },
    ],
  };
}
