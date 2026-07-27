import { NextResponse, type NextRequest } from 'next/server';

import { createServerNhostClient } from '@/lib/nhost/server';

const refreshTokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function loginRedirect(request: NextRequest) {
  const url = new URL('/login', request.url);
  url.searchParams.set('error', 'invalid-link');
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const refreshToken = request.nextUrl.searchParams.get('refreshToken');

  if (!refreshToken || !refreshTokenPattern.test(refreshToken)) {
    return loginRedirect(request);
  }

  try {
    const nhost = await createServerNhostClient();
    await nhost.auth.refreshToken({ refreshToken });
  } catch {
    return loginRedirect(request);
  }

  return NextResponse.redirect(new URL('/dashboard', request.url));
}
