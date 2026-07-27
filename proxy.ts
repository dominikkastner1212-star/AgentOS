import { NextResponse, type NextRequest } from 'next/server';

const protectedRoutePrefixes = ['/dashboard', '/agents', '/tasks', '/knowledge', '/approvals'];

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtectedRoute = protectedRoutePrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtectedRoute || request.cookies.has('nhostSession')) {
    return NextResponse.next();
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`);

  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/dashboard/:path*', '/agents/:path*', '/tasks/:path*', '/knowledge/:path*', '/approvals/:path*'],
};
