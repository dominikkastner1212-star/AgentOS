import { createClient } from '@nhost/nhost-js';

import { parsePublicEnv } from '@/lib/env';

export function createBrowserNhostClient() {
  const { NEXT_PUBLIC_NHOST_SUBDOMAIN, NEXT_PUBLIC_NHOST_REGION } = parsePublicEnv({
    NEXT_PUBLIC_NHOST_SUBDOMAIN: process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN,
    NEXT_PUBLIC_NHOST_REGION: process.env.NEXT_PUBLIC_NHOST_REGION,
  });

  return createClient({
    subdomain: NEXT_PUBLIC_NHOST_SUBDOMAIN,
    region: NEXT_PUBLIC_NHOST_REGION,
  });
}
