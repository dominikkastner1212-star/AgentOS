import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env';

describe('parsePublicEnv', () => {
  it('accepts the configured Nhost public environment', () => {
    expect(parsePublicEnv({
      NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NHOST_REGION: 'eu-central-1',
    })).toEqual({
      NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NHOST_REGION: 'eu-central-1',
    });
  });

  it('rejects an unsupported Nhost region', () => {
    expect(() => parsePublicEnv({
      NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NHOST_REGION: 'berlin',
    })).toThrow('NHOST_REGION');
  });
});
