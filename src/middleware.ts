import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/jwt';

const PUBLIC_AUTH_PAGES = ['/login', '/register', '/forgot-password'];
const PUBLIC_API_PREFIXES = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/forgot-password',
  '/api/auth/logout',
  '/api/calendar/ics/',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.endsWith('.ico') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.svg')
  ) {
    return NextResponse.next();
  }

  const isPublicApi = PUBLIC_API_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  if (isPublicApi) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  const isAuthPage = PUBLIC_AUTH_PAGES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isAuthPage) {
    // Allow staying on /register right after registration while user copies their recovery code
    if (session && pathname !== '/register') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith('/api/')) {
      const apiRes = NextResponse.json(
        { error: 'Sesi Anda belum aktif atau telah berakhir. Silakan masuk kembali.' },
        { status: 401 }
      );
      if (token) {
        apiRes.cookies.delete(SESSION_COOKIE_NAME);
      }
      return apiRes;
    }

    const loginUrl = new URL('/login', request.url);
    if (token) {
      loginUrl.searchParams.set('reason', 'timeout');
    }
    const redirectRes = NextResponse.redirect(loginUrl);
    if (token) {
      redirectRes.cookies.delete(SESSION_COOKIE_NAME);
    }
    return redirectRes;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
