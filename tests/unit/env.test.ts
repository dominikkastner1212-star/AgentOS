import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env';

describe('parsePublicEnv', () => {
  it('accepts the configured Nhost public environment', () => {
    expect(parsePublicEnv({
      NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NEXT_PUBLIC_NHOST_REGION: 'eu-central-1',
    })).toEqual({
      NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NEXT_PUBLIC_NHOST_REGION: 'eu-central-1',
    });
  });

  it('rejects an unsupported Nhost region', () => {
    expect(() => parsePublicEnv({
      NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NEXT_PUBLIC_NHOST_REGION: 'berlin',
    })).toThrow('NEXT_PUBLIC_NHOST_REGION');
  });
});
