import { describe, expect, it } from 'vitest';

import { parseSessionHandoff, safePostLoginPath } from '@/lib/auth/session-handoff';

describe('session handoff validation', () => {
  it('accepts a refresh token only from a POST body and keeps an allowed in-app destination', () => {
    expect(parseSessionHandoff({
      refreshToken: 'd9c83da7-b22c-44ea-b19c-5e9fef2ceb8d',
      next: '/tasks?filter=mine',
    })).toEqual({
      refreshToken: 'd9c83da7-b22c-44ea-b19c-5e9fef2ceb8d',
      next: '/tasks?filter=mine',
    });
  });

  it('rejects token-shaped values that are not UUID refresh tokens', () => {
    expect(() => parseSessionHandoff({ refreshToken: 'not-a-token' })).toThrow('refreshToken');
  });

  it('falls back to the dashboard for external or protocol-relative redirect targets', () => {
    expect(safePostLoginPath('https://attacker.example/steal')).toBe('/dashboard');
    expect(safePostLoginPath('//attacker.example/steal')).toBe('/dashboard');
    expect(safePostLoginPath('javascript:alert(1)')).toBe('/dashboard');
  });
});
