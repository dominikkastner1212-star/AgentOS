import { createClient } from '@nhost/nhost-js';
import type { SessionStorageBackend, StoredSession } from '@nhost/nhost-js/session';

import { parsePublicEnv } from '@/lib/env';

function createMemoryOnlyStorage(): SessionStorageBackend {
  let session: StoredSession | null = null;

  return {
    get: () => session,
    remove: () => { session = null; },
    set: (nextSession) => { session = nextSession; },
  };
}

export function createBrowserNhostClient() {
  const { NEXT_PUBLIC_NHOST_SUBDOMAIN, NEXT_PUBLIC_NHOST_REGION } = parsePublicEnv({
    NEXT_PUBLIC_NHOST_SUBDOMAIN: process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN,
    NEXT_PUBLIC_NHOST_REGION: process.env.NEXT_PUBLIC_NHOST_REGION,
  });

  return createClient({
    subdomain: NEXT_PUBLIC_NHOST_SUBDOMAIN,
    region: NEXT_PUBLIC_NHOST_REGION,
    storage: createMemoryOnlyStorage(),
  });
}
