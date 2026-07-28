import { createServerClient, withAdminSession } from '@nhost/nhost-js';
import type { SessionStorageBackend, StoredSession } from '@nhost/nhost-js/session';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';

import { parsePublicEnv } from '@/lib/env';

const sessionCookieName = 'nhostSession';

function parseSession(serializedSession: string | undefined): StoredSession | null {
  if (!serializedSession) return null;

  try {
    return JSON.parse(serializedSession) as StoredSession;
  } catch {
    return null;
  }
}

function clientOptions(storage: SessionStorageBackend) {
  const { NEXT_PUBLIC_NHOST_SUBDOMAIN, NEXT_PUBLIC_NHOST_REGION } = parsePublicEnv(process.env);
  return { region: NEXT_PUBLIC_NHOST_REGION, storage, subdomain: NEXT_PUBLIC_NHOST_SUBDOMAIN };
}

export function createAdminNhostClient() {
  const { NEXT_PUBLIC_NHOST_SUBDOMAIN, NEXT_PUBLIC_NHOST_REGION } = parsePublicEnv(process.env);
  const adminSecret = process.env.NHOST_ADMIN_SECRET;

  if (!adminSecret) {
    throw new Error('NHOST_ADMIN_SECRET is required for server-side data operations.');
  }

  const storage: SessionStorageBackend = {
    get: () => null,
    remove: () => {},
    set: () => {},
  };

  return createServerClient({
    configure: [withAdminSession({ adminSecret })],
    region: NEXT_PUBLIC_NHOST_REGION,
    storage,
    subdomain: NEXT_PUBLIC_NHOST_SUBDOMAIN,
  });
}

export async function createServerNhostClient() {
  const cookieStore = await cookies();
  const storage: SessionStorageBackend = {
    get: () => parseSession(cookieStore.get(sessionCookieName)?.value),
    remove: () => { throw new Error('Server component session storage is read-only'); },
    set: () => { throw new Error('Server component session storage is read-only'); },
  };

  return createServerClient(clientOptions(storage));
}

export function createResponseNhostClient(request: NextRequest, response: NextResponse) {
  const storage: SessionStorageBackend = {
    get: () => parseSession(request.cookies.get(sessionCookieName)?.value),
    remove: () => response.cookies.delete(sessionCookieName),
    set: (session) => response.cookies.set({
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 30,
      name: sessionCookieName,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      value: JSON.stringify(session),
    }),
  };

  return createServerClient(clientOptions(storage));
}
