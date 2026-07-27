import { createClient } from '@nhost/nhost-js';

import { parsePublicEnv } from '@/lib/env';

export function createBrowserNhostClient() {
  const { NHOST_SUBDOMAIN, NHOST_REGION } = parsePublicEnv(process.env);

  return createClient({
    subdomain: NHOST_SUBDOMAIN,
    region: NHOST_REGION,
  });
}
