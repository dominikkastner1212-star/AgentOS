import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env';

describe('parsePublicEnv', () => {
  it('rejects an invalid Supabase URL', () => {
    expect(() => parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'key',
    })).toThrow('NEXT_PUBLIC_SUPABASE_URL');
  });
});
