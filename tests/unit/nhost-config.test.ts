import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const nhostMocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createServerClient: vi.fn(),
}));

const nextMocks = vi.hoisted(() => ({
  cookies: vi.fn(),
}));

const envMocks = vi.hoisted(() => ({
  parsePublicEnv: vi.fn((input: Record<string, string | undefined>) => input),
}));

const originalNhostSubdomain = process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
const originalNhostRegion = process.env.NEXT_PUBLIC_NHOST_REGION;

vi.mock('@nhost/nhost-js', () => nhostMocks);
vi.mock('@/lib/env', () => envMocks);
vi.mock('next/headers', () => nextMocks);

import { createBrowserNhostClient } from '@/lib/nhost/browser';
import { createServerNhostClient } from '@/lib/nhost/server';

describe('Nhost client configuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN = 'bdteldypylaspmshvuth';
    process.env.NEXT_PUBLIC_NHOST_REGION = 'eu-central-1';
  });

  afterEach(() => {
    if (originalNhostSubdomain === undefined) {
      delete process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN;
    } else {
      process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN = originalNhostSubdomain;
    }

    if (originalNhostRegion === undefined) {
      delete process.env.NEXT_PUBLIC_NHOST_REGION;
    } else {
      process.env.NEXT_PUBLIC_NHOST_REGION = originalNhostRegion;
    }
  });

  it('configures the browser client with the public Nhost environment', () => {
    createBrowserNhostClient();

    expect(nhostMocks.createClient).toHaveBeenCalledWith({
      subdomain: 'bdteldypylaspmshvuth',
      region: 'eu-central-1',
    });
    expect(envMocks.parsePublicEnv).toHaveBeenCalledWith({
      NEXT_PUBLIC_NHOST_SUBDOMAIN: 'bdteldypylaspmshvuth',
      NEXT_PUBLIC_NHOST_REGION: 'eu-central-1',
    });
  });

  it('configures the server client with request cookies and no admin session', async () => {
    const cookieStore = {
      delete: vi.fn(),
      get: vi.fn(),
      set: vi.fn(),
    };
    nextMocks.cookies.mockResolvedValue(cookieStore);

    await createServerNhostClient();

    expect(nhostMocks.createServerClient).toHaveBeenCalledWith(expect.objectContaining({
      region: 'eu-central-1',
      storage: expect.any(Object),
      subdomain: 'bdteldypylaspmshvuth',
    }));

    const [options] = nhostMocks.createServerClient.mock.calls[0];
    options.storage.get();

    expect(cookieStore.get).toHaveBeenCalledWith('nhostSession');
    expect(options).not.toHaveProperty('configure');
  });
});
