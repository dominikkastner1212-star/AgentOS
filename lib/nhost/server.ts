import { createServerClient } from '@nhost/nhost-js';
import type { SessionStorageBackend, StoredSession } from '@nhost/nhost-js/session';
import { cookies } from 'next/headers';

import { parsePublicEnv } from '@/lib/env';

const sessionCookieName = 'nhostSession';

function createCookieStorage(cookieStore: Awaited<ReturnType<typeof cookies>>): SessionStorageBackend {
  return {
    get(): StoredSession | null {
      const serializedSession = cookieStore.get(sessionCookieName)?.value;

      if (!serializedSession) {
        return null;
      }

      try {
        return JSON.parse(serializedSession) as StoredSession;
      } catch {
        return null;
      }
    },
    set(session: StoredSession): void {
      cookieStore.set({
        name: sessionCookieName,
        value: JSON.stringify(session),
        path: '/',
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30,
      });
    },
    remove(): void {
      cookieStore.delete(sessionCookieName);
    },
  };
}

export async function createServerNhostClient() {
  const { NEXT_PUBLIC_NHOST_SUBDOMAIN, NEXT_PUBLIC_NHOST_REGION } = parsePublicEnv(process.env);
  const cookieStore = await cookies();

  return createServerClient({
    subdomain: NEXT_PUBLIC_NHOST_SUBDOMAIN,
    region: NEXT_PUBLIC_NHOST_REGION,
    storage: createCookieStorage(cookieStore),
  });
}
