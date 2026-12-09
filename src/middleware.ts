import { NextResponse, type NextRequest } from 'next/server';

/** Cheap gate: no session cookie → /login. The real check (signature, status, permissions) runs on the server for every page and action. */
const PUBLIC = ['/login', '/i/', '/api/card-image', '/api/og-image', '/api/app-icon', '/manifest.webmanifest', '/api/calendar', '/api/landing-photo/', '/api/landing-music', '/_next', '/favicon', '/fonts'];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === '/' || PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next(); // '/' is the public wedding page
  if (!req.cookies.get('wd_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = pathname !== '/' ? `?next=${encodeURIComponent(pathname + search)}` : '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|jpg|svg|ico|woff2?)$).*)'] };
