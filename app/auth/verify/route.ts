import { NextResponse, type NextRequest } from 'next/server';

import { parseSessionHandoff } from '@/lib/auth/session-handoff';
import { createResponseNhostClient } from '@/lib/nhost/server';

function loginRedirect(request: NextRequest) {
  const url = new URL('/login', request.url);
  url.searchParams.set('error', 'invalid-link');
  return NextResponse.redirect(url);
}

export async function POST(request: NextRequest) {
  let handoff: { refreshToken: string; next: string };
  try {
    handoff = parseSessionHandoff(await request.json());
  } catch {
    return loginRedirect(request);
  }

  try {
    const response = NextResponse.json({ redirectTo: handoff.next });
    const nhost = createResponseNhostClient(request, response);
    await nhost.auth.refreshToken({ refreshToken: handoff.refreshToken });
    return response;
  } catch {
    return loginRedirect(request);
  }
}

export function GET(request: NextRequest) {
  return loginRedirect(request);
}
